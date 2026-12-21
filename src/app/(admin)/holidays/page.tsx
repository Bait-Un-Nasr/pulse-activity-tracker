import { fetchHolidays } from "./actions";
import { HolidaysClient } from "./_components/holidays-client";

const toDateStr = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export default async function HolidaysPage() {
  const holidays = await fetchHolidays();

  return (
    <div className="mt-6">
      <HolidaysClient initialHolidays={holidays} today={toDateStr(new Date())} />
    </div>
  );
}
