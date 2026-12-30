import { ApolloClient, HttpLink, InMemoryCache, gql } from '@apollo/client/core'

export interface EventPreview {
  uuid: string
  title: string
  picture: { url: string; alt: string } | null
}

interface SearchEventsResult {
  searchEvents: {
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
  query UpcomingEvents($beginsOn: DateTime!) {
    searchEvents(beginsOn: $beginsOn, sortBy: START_TIME_ASC, limit: 24, page: 1) {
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

export async function fetchUpcomingEvents(): Promise<EventPreview[]> {
  const { data } = await client.query<SearchEventsResult>({
    query: upcomingEventsQuery,
    variables: { beginsOn: new Date().toISOString() },
    fetchPolicy: 'no-cache',
  })

  if (!data?.searchEvents || !Array.isArray(data.searchEvents.elements)) {
    throw new Error('Réponse Mobilizon sans liste d’événements.')
  }

  return data.searchEvents.elements.map((event) => {
    if (!event?.uuid) throw new Error('Événement Mobilizon sans identifiant.')

    return {
      uuid: event.uuid,
      title: event.title?.trim() || 'Événement sans titre',
      picture: event.picture?.url
        ? { url: event.picture.url, alt: event.picture.alt ?? '' }
        : null,
    }
  })
}
