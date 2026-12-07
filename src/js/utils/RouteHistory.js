const STORAGE_KEY = 'route-search-history'
const MAX_HISTORY_ENTRIES = 10

const loadRouteHistory = () => {
  try {
    const savedHistory = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]')
    if (!Array.isArray(savedHistory)) return []

    return savedHistory.filter((entry) => (
      entry &&
      typeof entry.id === 'string' &&
      entry.fromLocation &&
      entry.toLocation &&
      typeof entry.createdAt === 'string'
    )).slice(0, MAX_HISTORY_ENTRIES)
  } catch (error) {
    console.error('Unable to load route search history:', error)
    return []
  }
}

const saveRouteHistory = (history) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(history.slice(0, MAX_HISTORY_ENTRIES)))
  } catch (error) {
    console.error('Unable to save route search history:', error)
  }
}

const addRouteHistoryEntry = (history, entry) => {
  const getLocationKey = (location) => JSON.stringify(location.coords || location.name)
  const entryKey = `${getLocationKey(entry.fromLocation)}:${getLocationKey(entry.toLocation)}`

  return [
    entry,
    ...history.filter((savedEntry) => (
      `${getLocationKey(savedEntry.fromLocation)}:${getLocationKey(savedEntry.toLocation)}` !== entryKey
    )),
  ].slice(0, MAX_HISTORY_ENTRIES)
}

export {
  loadRouteHistory,
  saveRouteHistory,
  addRouteHistoryEntry,
}
