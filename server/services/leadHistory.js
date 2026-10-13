export function buildLeadHistoryEntry({
  field,
  previousValue,
  newValue,
  changedBy,
  changedAt = new Date()
}) {
  return {
    action: `Lead ${field} updated`,
    changedBy,
    previousValue: String(previousValue ?? ''),
    newValue: String(newValue ?? ''),
    changedAt
  };
}
