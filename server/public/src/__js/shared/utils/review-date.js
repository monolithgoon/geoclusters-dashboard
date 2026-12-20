export function daysSinceReview(isoDate, now = new Date()) {
   const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
   if (!match) return null;

   const year = Number(match[1]);
   const month = Number(match[2]);
   const day = Number(match[3]);
   const reviewed = new Date(year, month - 1, day);
   if (
      reviewed.getFullYear() !== year
      || reviewed.getMonth() !== month - 1
      || reviewed.getDate() !== day
   ) return null;

   const reviewedUtc = Date.UTC(year, month - 1, day);
   const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
   return Math.round((todayUtc - reviewedUtc) / 86400000);
}

export function formatRelativeReviewDate(isoDate, now = new Date()) {
   const days = daysSinceReview(isoDate, now);
   if (days === null || days < 0) return null;
   if (days === 0) return "Today";

   const ago = (count, unit) => `${count} ${unit}${count === 1 ? "" : "s"} ago`;
   if (days < 7) return ago(days, "day");
   if (days < 30) return ago(Math.floor(days / 7), "week");
   if (days < 365) return ago(Math.min(11, Math.floor(days / 30)), "month");
   return ago(Math.floor(days / 365), "year");
}

export function matchesReviewGroup(group, isoDate, now = new Date()) {
   const days = daysSinceReview(isoDate, now);
   if (group === "all") return true;
   if (group === "never") return days === null;
   if (days === null || days < 0) return false;
   if (group === "today") return days === 0;
   if (group === "week") return days <= 6;
   if (group === "month") return days <= 29;
   if (group === "older") return days >= 30;
   return false;
}
