import { ApolloClient, HttpLink, InMemoryCache, gql } from '@apollo/client/core'

// Données minimales nécessaires à l'aperçu et à la pagination des événements.
export interface EventPreview {
  uuid: string
  title: string
  picture: { url: string; alt: string } | null
}

export interface EventPage {
  events: EventPreview[]
  total: number
}

export const EVENT_PAGE_SIZE = 24

interface SearchEventsResult {
  searchEvents: {
    total: number
    elements: ({
      uuid: string | null
      title: string | null
      picture: { url: string | null; alt: string | null } | null
    } | null)[]
  } | null
}

const client = new ApolloClient({
  link: new HttpLink({ uri: import.meta.env.VITE_MOBILIZON_API_URL ?? 'https://leguit.org/api' }),
  cache: new InMemoryCache(),
})

const upcomingEventsQuery = gql`
  query UpcomingEvents($beginsOn: DateTime!, $page: Int!, $limit: Int!) {
    searchEvents(beginsOn: $beginsOn, sortBy: START_TIME_ASC, limit: $limit, page: $page) {
      total
      elements {
        uuid
        title
        picture {
          url
          alt
        }
      }
    }
  }
`

// Récupère une page chronologique et normalise les champs facultatifs de Mobilizon.
export async function fetchUpcomingEvents(beginsOn: string, page: number): Promise<EventPage> {
  const { data } = await client.query<SearchEventsResult>({
    query: upcomingEventsQuery,
    variables: { beginsOn, page, limit: EVENT_PAGE_SIZE },
    fetchPolicy: 'no-cache',
  })

  if (!data?.searchEvents || !Array.isArray(data.searchEvents.elements)
    || !Number.isInteger(data.searchEvents.total) || data.searchEvents.total < 0) {
    throw new Error('Réponse Mobilizon sans liste d’événements.')
  }

  const events = data.searchEvents.elements.map((event) => {
    if (!event?.uuid) throw new Error('Événement Mobilizon sans identifiant.')

    return {
      uuid: event.uuid,
      title: event.title?.trim() || 'Événement sans titre',
      picture: event.picture?.url
        ? { url: event.picture.url, alt: event.picture.alt ?? '' }
        : null,
    }
  })
  // Un total annonçant encore des résultats ne doit pas masquer une page manquante.
  if (!events.length && data.searchEvents.total > (page - 1) * EVENT_PAGE_SIZE) {
    throw new Error('Réponse Mobilizon avec une page d’événements manquante.')
  }
  return { events, total: data.searchEvents.total }
}
