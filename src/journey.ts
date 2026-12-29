export const routes = [
  {
    from: "Tokyo",
    to: "Kyoto",
    kanji: "京都",
    line: "City lights",
    number: "01",
  },
  {
    from: "Matsumoto",
    to: "Nagano",
    kanji: "長野",
    line: "Alpine valley",
    number: "02",
  },
  {
    from: "Kamakura",
    to: "Enoshima",
    kanji: "江ノ島",
    line: "Pacific coast",
    number: "03",
  },
];
export type Ticket = { route: number; minutes: number; end: number };
export function isRoute(id: unknown): id is number {
  return (
    typeof id === "number" &&
    Number.isInteger(id) &&
    id >= 0 &&
    id < routes.length
  );
}
export function ticketBook(value: unknown): Ticket[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (t) =>
      t &&
      isRoute(t.route) &&
      Number.isInteger(t.minutes) &&
      t.minutes >= 1 &&
      t.minutes <= 120 &&
      Number.isSafeInteger(t.end) &&
      t.end > 0 &&
      t.end <= 8640000000000000,
  );
}
export function issueTicket(book: Ticket[], ticket: Ticket) {
  return book.some((t) => t.end === ticket.end) ? book : [ticket, ...book];
}
