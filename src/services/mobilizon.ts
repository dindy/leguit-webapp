import { ApolloClient, HttpLink, InMemoryCache, gql } from '@apollo/client/core'
import { CombinedGraphQLErrors } from '@apollo/client/errors'
import type { WhereArea } from '../utils/where'

// Données minimales nécessaires à l'aperçu et à la pagination des événements.
export interface EventPreview {
  uuid: string
  title: string
  picture: { url: string; alt: string } | null
  beginsOn: string | null
  showStartTime: boolean
  timezone: string | null
  organizer: { name: string; avatarUrl: string | null } | null
  category: string | null
  tags: string[]
  address: string | null
  // Renseigné uniquement pour un événement publié par un groupe.
  organizerId?: string
}

export interface EventPage {
  events: EventPreview[]
  total: number
}

export interface EventDetails extends EventPreview {
  endsOn: string | null
  showEndTime: boolean
  description: string | null
  coordinates: { latitude: number; longitude: number } | null
  eventUrl: string | null
  organizerUrl: string | null
  websiteUrl: string | null
  ticketUrl: string | null
  priceUrls: string[]
}

export const EVENT_PAGE_SIZE = 24

export interface Category {
  id: string
  name: string
}

export type SearchFilters = Partial<WhereArea> & {
  categoryOneOf?: string[]
  term?: string
}

export interface Organizer {
  // Identifiant fédéré du groupe : « nom » ou « nom@domaine ».
  id: string
  name: string
  avatarUrl: string | null
}

export const ORGANIZER_PAGE_SIZE = 20

interface MobilizonActor {
  name: string | null
  preferredUsername: string | null
  avatar: { url: string | null } | null
  url?: string | null
  domain?: string | null
}

interface MobilizonEvent {
  uuid: string | null
  title: string | null
  picture: { url: string | null; alt: string | null } | null
  beginsOn: string | null
  options: { showStartTime: boolean | null; timezone: string | null } | null
  attributedTo: MobilizonActor | null
  organizerActor: MobilizonActor | null
  category: string | null
  tags: ({ title: string | null } | null)[] | null
  physicalAddress: { description: string | null; street: string | null; locality: string | null } | null
}

interface MobilizonEventDetails extends MobilizonEvent {
  endsOn: string | null
  description: string | null
  url: string | null
  onlineAddress: string | null
  externalParticipationUrl: string | null
  metadata: ({ key: string | null; value: string | null } | null)[] | null
  physicalAddress: (NonNullable<MobilizonEvent['physicalAddress']> & { geom: string | null }) | null
  options: (NonNullable<MobilizonEvent['options']> & {
    showEndTime: boolean | null
    offers: ({ url: string | null } | null)[] | null
  }) | null
}

interface CategoriesResult {
  config: { eventCategories: ({ id: string | null; label: string | null } | null)[] | null } | null
}

interface SearchEventsResult extends CategoriesResult {
  searchEvents: {
    total: number
    elements: (MobilizonEvent | null)[]
  } | null
}

interface EventDetailsResult extends CategoriesResult {
  event: MobilizonEventDetails | null
}

const client = new ApolloClient({
  link: new HttpLink({
    uri: import.meta.env.VITE_MOBILIZON_API_URL ?? 'https://leguit.org/api',
    headers: { 'Accept-Language': 'fr' },
  }),
  cache: new InMemoryCache(),
})

const upcomingEventsQuery = gql`
  query UpcomingEvents(
    $beginsOn: DateTime!, $page: Int!, $limit: Int!,
    $location: String, $radius: Float, $categoryOneOf: [String], $term: String
  ) {
    config {
      eventCategories { id label }
    }
    searchEvents(
      beginsOn: $beginsOn
      location: $location
      radius: $radius
      categoryOneOf: $categoryOneOf
      term: $term
      sortBy: START_TIME_ASC
      limit: $limit
      page: $page
    ) {
      total
      elements {
        uuid
        title
        beginsOn
        options { showStartTime timezone }
        category
        tags { title }
        attributedTo { name preferredUsername domain avatar { url } }
        organizerActor { name preferredUsername avatar { url } }
        physicalAddress { description street locality }
        picture {
          url
          alt
        }
      }
    }
  }
`

const categoriesQuery = gql`
  query FullConfig {
    config { eventCategories { id label } }
  }
`

const organizersQuery = gql`
  query SearchGroups($term: String, $limit: Int!) {
    searchGroups(term: $term, limit: $limit) {
      total
      elements { preferredUsername domain name avatar { url } }
    }
  }
`

const eventDetailsQuery = gql`
  query EventDetails($uuid: UUID!) {
    config { eventCategories { id label } }
    event(uuid: $uuid) {
      uuid title beginsOn endsOn description url onlineAddress externalParticipationUrl
      picture { url alt }
      options { showStartTime showEndTime timezone offers { url } }
      attributedTo { name preferredUsername avatar { url } url }
      organizerActor { name preferredUsername avatar { url } }
      category tags { title }
      physicalAddress { description street locality geom }
      metadata { key value }
    }
  }
`

function actorHandle(actor: MobilizonActor | null): string | undefined {
  const username = actor?.preferredUsername?.trim()
  if (!username) return undefined
  return actor?.domain ? `${username}@${actor.domain}` : username
}

function getCategories(config: CategoriesResult['config']): Map<string, string> {
  if (!Array.isArray(config?.eventCategories)) {
    throw new Error('Réponse Mobilizon sans catégories d’événements.')
  }
  const categories = new Map<string, string>()
  for (const category of config.eventCategories) {
    if (category?.id && category.label?.trim()) categories.set(category.id, category.label.trim())
  }
  return categories
}

// Les aperçus et les détails partagent la même normalisation des champs Mobilizon.
function normalizeEvent(event: MobilizonEvent | null, categories: Map<string, string>): EventPreview {
  if (!event?.uuid) throw new Error('Événement Mobilizon sans identifiant.')
  if (event.beginsOn && Number.isNaN(Date.parse(event.beginsOn))) {
    throw new Error('Événement Mobilizon avec une date invalide.')
  }

  const groupName = event.attributedTo?.name?.trim() || event.attributedTo?.preferredUsername?.trim()
  const actor = groupName ? event.attributedTo : event.organizerActor
  const organizerName = actor?.name?.trim() || actor?.preferredUsername?.trim()
  const place = event.physicalAddress?.description?.trim() || event.physicalAddress?.street?.trim()
  const city = event.physicalAddress?.locality?.trim()
  const address = place && city && !place.toLocaleLowerCase('fr-FR').includes(city.toLocaleLowerCase('fr-FR'))
    ? `${place}, ${city}`
    : place || city || null
  const category = event.category ? categories.get(event.category) : null
  if (event.category && !category) {
    console.warn('Catégorie Mobilizon sans libellé :', event.category)
  }

  return {
    uuid: event.uuid,
    title: event.title?.trim() || 'Événement sans titre',
    picture: event.picture?.url ? { url: event.picture.url, alt: event.picture.alt ?? '' } : null,
    beginsOn: event.beginsOn ?? null,
    showStartTime: event.options?.showStartTime === true,
    timezone: event.options?.timezone || null,
    organizer: organizerName ? { name: organizerName, avatarUrl: actor?.avatar?.url || null } : null,
    category: category || event.category?.replaceAll('_', ' ') || null,
    tags: (event.tags ?? []).flatMap((tag) => {
      const title = tag?.title?.trim().replace(/^#+/, '')
      return title ? [title] : []
    }),
    address,
    organizerId: actorHandle(event.attributedTo),
  }
}

// Les liens fournis par des instances fédérées ne doivent pas exécuter de scripts.
function httpUrl(value: string | null | undefined): string | null {
  if (!value?.trim()) return null
  try {
    const url = new URL(value.trim())
    if (url.protocol === 'https:' || url.protocol === 'http:') return url.href
  } catch {
    console.warn('URL Mobilizon invalide :', value)
    return null
  }
  console.warn('Protocole d’URL Mobilizon non pris en charge :', value)
  return null
}

// Mobilizon sérialise ses coordonnées WGS84 sous la forme « longitude;latitude ».
function parseCoordinates(value: string | null | undefined): EventDetails['coordinates'] {
  if (!value) return null
  const parts = value.split(';')
  const longitude = Number(parts[0])
  const latitude = Number(parts[1])
  if (parts.length === 2 && parts.every((part) => part.trim() !== '')
    && Number.isFinite(latitude) && Math.abs(latitude) <= 90
    && Number.isFinite(longitude) && Math.abs(longitude) <= 180) {
    return { latitude, longitude }
  }
  console.warn('Coordonnées Mobilizon invalides :', value)
  return null
}

export async function fetchCategories(): Promise<Category[]> {
  const { data } = await client.query<CategoriesResult>({ query: categoriesQuery, fetchPolicy: 'no-cache' })
  return Array.from(getCategories(data?.config ?? null), ([id, name]) => ({ id, name }))
    .sort((first, second) => first.name.localeCompare(second.name, 'fr'))
}

// Sans terme, Mobilizon renvoie les premiers groupes connus de l'instance.
export async function searchOrganizers(
  term: string,
  signal?: AbortSignal,
): Promise<{ organizers: Organizer[]; total: number }> {
  const { data } = await client.query<{
    searchGroups: { total: number; elements: (MobilizonActor | null)[] } | null
  }>({
    query: organizersQuery,
    variables: { term: term.trim(), limit: ORGANIZER_PAGE_SIZE },
    fetchPolicy: 'no-cache',
    context: { fetchOptions: { signal }, queryDeduplication: false },
  })

  if (!data?.searchGroups || !Array.isArray(data.searchGroups.elements)
    || !Number.isInteger(data.searchGroups.total) || data.searchGroups.total < 0) {
    throw new Error('Réponse Mobilizon sans liste d’organisateurs.')
  }
  const organizers = data.searchGroups.elements.flatMap((group) => {
    const id = actorHandle(group)
    return id ? [{ id, name: group?.name?.trim() || id, avatarUrl: group?.avatar?.url || null }] : []
  })
  return { organizers, total: data.searchGroups.total }
}

// Récupère une page chronologique et normalise les champs facultatifs de Mobilizon.
export async function fetchUpcomingEvents(
  beginsOn: string,
  page: number,
  signal?: AbortSignal,
  filters?: SearchFilters,
): Promise<EventPage> {
  const { data } = await client.query<SearchEventsResult>({
    query: upcomingEventsQuery,
    variables: { beginsOn, page, limit: EVENT_PAGE_SIZE, ...filters },
    fetchPolicy: 'no-cache',
    context: { fetchOptions: { signal }, queryDeduplication: false },
  })

  if (!data?.searchEvents || !Array.isArray(data.searchEvents.elements)
    || !Number.isInteger(data.searchEvents.total) || data.searchEvents.total < 0) {
    throw new Error('Réponse Mobilizon sans liste d’événements.')
  }
  const categories = getCategories(data.config)
  const events = data.searchEvents.elements.map((event) => normalizeEvent(event, categories))
  // Un total annonçant encore des résultats ne doit pas masquer une page manquante.
  if (!events.length && data.searchEvents.total > (page - 1) * EVENT_PAGE_SIZE) {
    throw new Error('Réponse Mobilizon avec une page d’événements manquante.')
  }
  return { events, total: data.searchEvents.total }
}

// Charge le détail indépendamment de l'accueil, pour permettre les liens directs et le rechargement.
export async function fetchEventDetails(uuid: string): Promise<EventDetails | null> {
  const { data, error } = await client.query<EventDetailsResult>({
    query: eventDetailsQuery,
    variables: { uuid },
    fetchPolicy: 'no-cache',
    errorPolicy: 'all',
  })

  if (error) {
    if (CombinedGraphQLErrors.is(error) && error.errors.length > 0 && error.errors.every((item) =>
      item.extensions?.code === 'event_not_found' || ('code' in item && item.code === 'event_not_found'))) {
      return null
    }
    throw error
  }
  if (!data) throw new Error('Réponse Mobilizon sans détail d’événement.')
  if (!('event' in data)) throw new Error('Réponse Mobilizon sans champ événement.')
  if (data.event === null) return null

  const event = data.event
  if (event.endsOn && Number.isNaN(Date.parse(event.endsOn))) {
    throw new Error('Événement Mobilizon avec une date de fin invalide.')
  }
  const preview = normalizeEvent(event, getCategories(data.config))
  const ticketMetadata = event.metadata?.find((item) => item?.key === 'mz:ticket:external_url')?.value
  return {
    ...preview,
    endsOn: event.endsOn ?? null,
    showEndTime: event.options?.showEndTime === true,
    description: event.description?.trim() || null,
    coordinates: parseCoordinates(event.physicalAddress?.geom),
    eventUrl: httpUrl(event.url),
    organizerUrl: httpUrl(event.attributedTo?.url),
    websiteUrl: httpUrl(event.onlineAddress),
    ticketUrl: httpUrl(ticketMetadata) ?? httpUrl(event.externalParticipationUrl),
    priceUrls: [...new Set((event.options?.offers ?? []).flatMap((offer) => {
      const url = httpUrl(offer?.url)
      return url ? [url] : []
    }))],
  }
}
