// Decides which visit a new page view belongs to. A visit is one visitor's
// activity with no pause longer than 30 minutes.

export const VISIT_GAP_MS = 30 * 60 * 1000;

export type VisitRef = { id: string; ref: string | null; lastSeenAt: Date };

export type VisitDecision = { kind: "reuse"; visitId: string } | { kind: "create"; inheritFrom: string | null };

export function decideVisit(input: {
  now: Date;
  // True for the first page view of a page load, which carries how the visitor arrived.
  isArrival: boolean;
  // Code of the personalized link that page load came through, if any.
  arrivalRef: string | null;
  // The visitor's most recent visit.
  latest: VisitRef | null;
  // The visit that already holds page views of this page load.
  loadVisit: VisitRef | null;
}): VisitDecision {
  const { now, isArrival, arrivalRef, latest, loadVisit } = input;
  const isOpen = (visit: VisitRef) => now.getTime() - visit.lastSeenAt.getTime() <= VISIT_GAP_MS;

  // In-site navigation: stay with the page load's visit while it is open. Once
  // it has gone quiet, start a new visit that remembers where the visitor came from.
  if (loadVisit) {
    return isOpen(loadVisit) ? { kind: "reuse", visitId: loadVisit.id } : { kind: "create", inheritFrom: loadVisit.id };
  }

  // A new page load joins the open visit, unless it comes through a different
  // personalized link: an opened link must always show up as its own visit.
  const opensLink = isArrival && arrivalRef !== null && arrivalRef !== latest?.ref;
  if (latest && isOpen(latest) && !opensLink) return { kind: "reuse", visitId: latest.id };

  return { kind: "create", inheritFrom: null };
}
