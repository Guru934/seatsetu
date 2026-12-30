import { daysUntil } from "./date";
import { Language } from "./types";

export interface StreakMotivation {
  tone: "milestone" | "progress" | "nudge";
  badge: string;
  title: string;
  message: string;
}

/**
 * Generates a personal, encouraging streak message for the student portal.
 * Distinct milestone messages at 3, 7, 15, and 30+ days, plus a gentle nudge
 * when today's attendance has not been marked yet.
 */
export function getStreakMotivation(params: {
  studentName: string;
  streakDays: number;
  attendedToday: boolean;
  lang: Language;
}): StreakMotivation {
  const firstName =
    params.studentName.trim().split(/\s+/)[0] || params.studentName.trim() || "Dost";
  const d = Math.max(0, Math.floor(params.streakDays));
  const isHi = params.lang === "hinglish";

  // Milestone celebrations (30+, 15+, 7+, 3+)
  if (d >= 30) {
    return {
      tone: "milestone",
      badge: isHi ? "30+ din champion" : "30+ Day Milestone",
      title: isHi
        ? `Kamaal kar diya, ${firstName}! You achieved it!`
        : `Incredible, ${firstName}! You achieved it!`,
      message: isHi
        ? `${d} din lagataar! Aisi discipline hi selection dilati hai.${
            params.attendedToday
              ? " Aaj bhi steady chal raha hai — proud of you!"
              : " Aaj ka check-in lagana mat bhoolna — streak ko aur lamba karo!"
          }`
        : `${d} days in a row! That consistency builds real results.${
            params.attendedToday
              ? " Checked in today too — keep shining!"
              : " Don't forget to check in today to extend your streak!"
          }`,
    };
  }

  if (d >= 15) {
    return {
      tone: "milestone",
      badge: isHi ? "15 din milestone" : "15-Day Milestone",
      title: isHi
        ? `Shaandaar, ${firstName}! Half-month streak!`
        : `Well done, ${firstName}! 15+ day streak!`,
      message: isHi
        ? `${d} din bina ruke padhai — ab ye aapki aadat ban chuki hai.${
            params.attendedToday
              ? " Keep it up!"
              : " Aaj attendance lagao aur apni streak safe rakho."
          }`
        : `${d} consecutive days of focus — you're building a strong habit.${
            params.attendedToday
              ? " Keep it up!"
              : " Check in today to keep your momentum alive."
          }`,
    };
  }

  if (d >= 7) {
    return {
      tone: "milestone",
      badge: isHi ? "7 din streak" : "7-Day Milestone",
      title: isHi
        ? `Well done, ${firstName}! Poora hafta streak!`
        : `Well done, ${firstName}! A full week!`,
      message: isHi
        ? `${d} din lagataar study — sabse mushkil shuruat aapne paar kar li.${
            params.attendedToday
              ? " Agla target: 15 din!"
              : " Aaj abhi check-in nahi hua — chhota session bhi count hota hai!"
          }`
        : `${d} straight days of showing up — the hardest part is behind you.${
            params.attendedToday
              ? " Next goal: 15 days!"
              : " Haven't checked in today yet — even a short session counts!"
          }`,
    };
  }

  if (d >= 3) {
    return {
      tone: "milestone",
      badge: isHi ? "3 din streak" : "3-Day Milestone",
      title: isHi
        ? `Keep it up, ${firstName}!`
        : `Keep it up, ${firstName}!`,
      message: isHi
        ? `${d} din lagataar aa rahe ho — bahut achhi shuruat hai!${
            params.attendedToday
              ? " Agla target: 7 din!"
              : " Aaj ka check-in lagao aur 7 din ke kareeb pahuncho."
          }`
        : `${d} days in a row — great start!${
            params.attendedToday
              ? " Next target: 7 days!"
              : " Check in today to keep the streak growing."
          }`,
    };
  }

  if (d > 0) {
    return {
      tone: params.attendedToday ? "progress" : "nudge",
      badge: isHi ? `${d} din` : `${d}-Day Streak`,
      title: params.attendedToday
        ? isHi
          ? `Achhi shuruat, ${firstName}!`
          : `Nice start, ${firstName}!`
        : isHi
        ? `Aaj streak bachaye rakho, ${firstName}`
        : `Keep your streak alive, ${firstName}`,
      message: params.attendedToday
        ? isHi
          ? "3 din streak sirf thodi door hai. Roz aise hi check-in karte raho!"
          : "You're on your way to a 3-day milestone. Keep showing up!"
        : isHi
        ? "Aaj abhi attendance nahi lagi hai. QR scan karke check-in karo!"
        : "No attendance logged today yet. Scan the entrance QR to check in!",
    };
  }

  return {
    tone: "nudge",
    badge: isHi ? "Aaj shuru karo" : "Start Today",
    title: isHi
      ? `Chalo ${firstName}, aaj se shuru karte hain`
      : `Ready to start, ${firstName}?`,
    message: isHi
      ? "Aaj attendance nahi lagi hai. Entrance QR scan karo aur 3 din ki pehli streak banao!"
      : "No check-in today yet. Scan the entrance QR to kick off your first 3-day streak!",
  };
}

export interface ExamCountdown {
  daysLeft: number;
  label: string;
  sublabel: string;
  urgency: "calm" | "soon" | "urgent" | "today" | "passed";
}

export function getExamCountdown(
  examDate: string,
  examName: string | undefined,
  lang: Language
): ExamCountdown {
  const days = daysUntil(examDate);
  const name = examName?.trim() || "Exam";
  const isHi = lang === "hinglish";

  if (days < 0) {
    return {
      daysLeft: days,
      label: isHi ? `${name} ho chuka hai` : `${name} has passed`,
      sublabel: isHi
        ? "Agla exam target aur date update karein."
        : "Update your next target exam and date.",
      urgency: "passed",
    };
  }
  if (days === 0) {
    return {
      daysLeft: 0,
      label: isHi ? `Aaj ${name} hai!` : `${name} is today!`,
      sublabel: isHi ? "All the best! Shaanti se paper do." : "All the best! Stay calm and do your best.",
      urgency: "today",
    };
  }
  if (days <= 7) {
    return {
      daysLeft: days,
      label: isHi
        ? `${name} me ${days} ${days === 1 ? "din" : "din"} baaki`
        : `${days} ${days === 1 ? "day" : "days"} left for ${name}`,
      sublabel: isHi ? "Final revision week — focus banaye rakho!" : "Final revision week — stay focused!",
      urgency: "urgent",
    };
  }
  if (days <= 30) {
    return {
      daysLeft: days,
      label: isHi
        ? `${name} me ${days} din baaki`
        : `${days} days left for ${name}`,
      sublabel: isHi ? "Mock tests aur revision tez karne ka time." : "Great time to focus on mocks and revision.",
      urgency: "soon",
    };
  }
  return {
    daysLeft: days,
    label: isHi
      ? `${name} me ${days} din baaki`
      : `${days} days left for ${name}`,
    sublabel: isHi ? "Roz thoda-thoda consistency se bada result." : "Steady daily hours build big results.",
    urgency: "calm",
  };
}

export function clampDailyGoalMinutes(raw: number): number | null {
  if (!Number.isFinite(raw)) return null;
  const rounded = Math.round(raw);
  if (rounded < 30 || rounded > 960) return null;
  return rounded;
}

export function getDailyGoalProgress(todayMinutes: number, goalMinutes: number): {
  percent: number;
  remainingMinutes: number;
  achieved: boolean;
} {
  const safeGoal = Math.max(30, goalMinutes);
  const safeToday = Math.max(0, Math.round(todayMinutes));
  const percent = Math.min(100, Math.round((safeToday / safeGoal) * 100));
  const remainingMinutes = Math.max(0, safeGoal - safeToday);
  return {
    percent,
    remainingMinutes,
    achieved: safeToday >= safeGoal,
  };
}
