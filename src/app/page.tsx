import Link from "next/link";
import { Logo } from "@/components/Logo";
import {
  IconAlert,
  IconArrowRight,
  IconCheck,
  IconClock,
  IconGrid,
  IconList,
  IconPhone,
  IconRupee,
  IconWhatsApp,
} from "@/components/Icons";

const PROBLEMS = [
  {
    title: "Register me kat-pit aur confusion",
    desc: "Kaunsi seat kis student ke paas hai? Seat badalne ya chhodne par register poora ganda ho jata hai.",
  },
  {
    title: "Morning / Evening shift overlap",
    desc: "Ek seat pe 2 alag shift ke students dene me galti hoti hai — double booking se jhagda aur awkwardness.",
  },
  {
    title: "Fee due dates yaad nahi rehte",
    desc: "Har mahine kis-kis ko fee ke liye bolna hai, check karna mushkil hai. Cash collection leak hota hai.",
  },
  {
    title: "Waiting list WhatsApp pe kho jati hai",
    desc: "Seat khaali hoti hai par purana message nahi milta. Naye student ko seat de kar purane waiting students chhoot jate hain.",
  },
];

const FEATURES = [
  {
    icon: IconGrid,
    title: "Visual Seat Map",
    desc: "Apni library ke hisaab se halls/blocks, seats, prefix aur shifts khud configure karo — har seat ka status ek nazar me dekho.",
  },
  {
    icon: IconClock,
    title: "Smart Shift Modeling",
    desc: "Morning, Evening aur Full Day shifts built-in. Ek hi seat pe alag students bina overlap ke manage karo.",
  },
  {
    icon: IconWhatsApp,
    title: "1-Tap WhatsApp Reminders",
    desc: "Seedhe student ke WhatsApp pe polite Hinglish fee reminder bhejo — prefilled message, koi API cost nahi.",
  },
  {
    icon: IconRupee,
    title: "Fees & Payment History",
    desc: "Ek click me 'Mark Paid' karo — due date apne aap 1 mahina aage badh jayega aur monthly collection update hoga.",
  },
  {
    icon: IconList,
    title: "Auto Waiting List Suggestion",
    desc: "Jaise hi kisi shift me seat free ho, SeatSetu turant waiting list se best matching student suggest karta hai.",
  },
  {
    icon: IconPhone,
    title: "Phone-First, Fast & Simple",
    desc: "Patna ke owners ke liye bana hai — heavy laptop ya training ki zarurat nahi. Seedhe mobile pe chalta hai.",
  },
];

const DEMO_SEATS = [
  { num: 1, status: "occupied" },
  { num: 2, status: "expired" },
  { num: 3, status: "expiring" },
  { num: 4, status: "occupied" },
  { num: 5, status: "occupied" },
  { num: 6, status: "free" },
  { num: 7, status: "expiring" },
  { num: 8, status: "occupied" },
  { num: 9, status: "free" },
  { num: 10, status: "occupied" },
  { num: 11, status: "occupied" },
  { num: 12, status: "free" },
];

const STATUS_CLASS: Record<string, string> = {
  occupied: "bg-teal-50 text-teal-800 border-teal-200",
  free: "bg-emerald-50 text-emerald-700 border-emerald-200 border-dashed",
  expiring: "bg-amber-50 text-amber-800 border-amber-300",
  expired: "bg-rose-50 text-rose-700 border-rose-300",
};

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <Link href="/" className="shrink-0">
            <Logo />
          </Link>
          <nav className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex">
            <a href="#problems" className="transition hover:text-teal-700">
              Problems
            </a>
            <a href="#features" className="transition hover:text-teal-700">
              Features
            </a>
            <a href="#pricing" className="transition hover:text-teal-700">
              Pricing
            </a>
          </nav>
          <div className="flex items-center gap-2">
            <Link
              href="/demo"
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-800"
            >
              Live Demo
              <IconArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden border-b border-slate-200/70 bg-white">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,#ccfbf1_0%,transparent_45%),radial-gradient(circle_at_bottom_left,#fef3c7_0%,transparent_40%)] opacity-60" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-12 lg:gap-12 lg:py-20">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800">
              <span className="h-2 w-2 rounded-full bg-teal-600" />
              Made for Patna Study Libraries • Musallahpur Hat, Boring Road, Kankarbagh
            </div>

            <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl sm:leading-[1.12]">
              Register aur WhatsApp ka{" "}
              <span className="text-teal-700">jhanjhat khatam.</span>{" "}
              Apni library smart chalao.
            </h1>

            <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
              Patna ke self-study libraries ke liye simple software — Morning, Evening aur Full Day
              seat map, automatic fee due alerts, 1-tap WhatsApp reminders aur smart waiting list.
              Seedhe apne phone se manage karo.
            </p>

            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link
                href="/demo"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-6 py-3.5 text-base font-semibold text-white shadow-md shadow-teal-900/15 transition hover:bg-teal-800"
              >
                Live Demo Dekho (Free)
                <IconArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#pricing"
                className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-6 py-3.5 text-base font-semibold text-slate-800 transition hover:bg-slate-50"
              >
                Plans & Pricing (₹499 se)
              </a>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <IconCheck className="h-4 w-4 text-teal-600" />
                No setup headache
              </span>
              <span className="inline-flex items-center gap-1.5">
                <IconCheck className="h-4 w-4 text-teal-600" />
                Mobile-first design
              </span>
              <span className="inline-flex items-center gap-1.5">
                <IconCheck className="h-4 w-4 text-teal-600" />
                BPSC / SSC / NEET batches ready
              </span>
            </div>
          </div>

          {/* Interactive-style Preview Card */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xl shadow-slate-900/5 sm:p-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">
                    Nalanda Library • Live Preview
                  </p>
                  <p className="text-sm font-bold text-slate-900">Morning Shift (6 AM – 2 PM)</p>
                </div>
                <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                  3 Free Seats
                </span>
              </div>

              <div className="mt-4 grid grid-cols-4 gap-2">
                {DEMO_SEATS.map((seat) => (
                  <div
                    key={seat.num}
                    className={`flex h-12 flex-col items-center justify-center rounded-lg border text-xs font-bold ${STATUS_CLASS[seat.status]}`}
                  >
                    <span>S-{seat.num}</span>
                    <span className="text-[9px] font-medium capitalize opacity-80">
                      {seat.status}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-amber-900">
                      Priya Kumari • Seat #2 (NEET)
                    </p>
                    <p className="text-[11px] text-amber-700">₹700 fee 3 din se overdue hai</p>
                  </div>
                  <Link
                    href="/demo?tab=fees"
                    className="shrink-0 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-700"
                  >
                    Remind
                  </Link>
                </div>
              </div>

              <Link
                href="/demo"
                className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl bg-slate-900 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"
              >
                Poora Demo Kholein
                <IconArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Problems */}
      <section id="problems" className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold uppercase tracking-wider text-amber-600">
            Roz ki dikkat
          </p>
          <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Register aur WhatsApp se library chalane me ye jhanjhat roz hota hai
          </h2>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {PROBLEMS.map((item) => (
            <div
              key={item.title}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                <IconAlert className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-bold text-slate-900">{item.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section id="features" className="border-y border-slate-200/80 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold uppercase tracking-wider text-teal-700">
              SeatSetu Solution
            </p>
            <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Sab kuch ek jagah — seat se fee collection tak
            </h2>
            <p className="mt-2 text-sm text-slate-600 sm:text-base">
              No complicated dashboards. Sirf wahi features jo Patna ke library owner ko roz kaam aate hain.
            </p>
          </div>

          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5 transition hover:border-teal-200 hover:bg-white hover:shadow-sm"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-700 text-white">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-base font-bold text-slate-900">{feat.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{feat.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-semibold uppercase tracking-wider text-teal-700">
            Simple Pricing
          </p>
          <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            1 student ki fee se bhi kam me poori library manage karo
          </h2>
          <p className="mt-2 text-sm text-slate-600 sm:text-base">
            14 din free trial, card nahi chahiye. Pasand aaye tab hi plan continue karein.
          </p>
        </div>

        <div className="mx-auto mt-10 grid max-w-4xl gap-6 md:grid-cols-2">
          {/* Basic */}
          <div className="flex flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <h3 className="text-lg font-bold text-slate-900">Basic</h3>
            <p className="mt-1 text-sm text-slate-500">Chhoti library (up to 60 seats) ke liye</p>
            <div className="mt-5 flex items-baseline gap-1">
              <span className="text-4xl font-extrabold tracking-tight text-slate-900">₹499</span>
              <span className="text-sm font-medium text-slate-500">/month</span>
            </div>
            <p className="mt-1 text-xs font-medium text-teal-700">
              14 din free trial, card nahi chahiye
            </p>
            <ul className="mt-6 flex-1 space-y-3 text-sm text-slate-700">
              {[
                "Up to 60 seats + visual seat map",
                "Morning / Evening / Full Day shifts",
                "Student records & exam target tags",
                "Fee due list & payment history",
                "1-tap WhatsApp Hinglish reminders",
                "Phone pe fast access",
              ].map((line) => (
                <li key={line} className="flex items-start gap-2.5">
                  <IconCheck className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
            <Link
              href="/login"
              className="mt-8 inline-flex w-full items-center justify-center rounded-xl border border-teal-700 bg-white px-4 py-3 text-sm font-semibold text-teal-700 transition hover:bg-teal-50"
            >
              14-Din Free Trial Shuru Karein
            </Link>
            <Link
              href="/demo"
              className="mt-2.5 block text-center text-xs font-semibold text-slate-500 transition hover:text-teal-700 hover:underline"
            >
              Pehle demo try karein →
            </Link>
          </div>

          {/* Pro */}
          <div className="relative flex flex-col rounded-2xl border-2 border-teal-700 bg-white p-6 shadow-lg shadow-teal-900/10 sm:p-8">
            <span className="absolute -top-3 right-6 rounded-full bg-amber-500 px-3 py-0.5 text-xs font-bold text-white shadow-sm">
              Most Popular
            </span>
            <h3 className="text-lg font-bold text-slate-900">Pro</h3>
            <p className="mt-1 text-sm text-slate-500">Badi & multi-branch libraries (unlimited seats)</p>
            <div className="mt-5 flex items-baseline gap-1">
              <span className="text-4xl font-extrabold tracking-tight text-slate-900">₹999</span>
              <span className="text-sm font-medium text-slate-500">/month</span>
            </div>
            <p className="mt-1 text-xs font-medium text-teal-700">
              14 din free trial, card nahi chahiye
            </p>
            <ul className="mt-6 flex-1 space-y-3 text-sm text-slate-700">
              {[
                "Everything in Basic plan",
                "Unlimited seats & multiple halls/floors",
                "Smart waiting list auto-suggestions",
                "Monthly collection reports & export",
                "Priority WhatsApp & phone support (Patna)",
                "Staff login + owner overview (coming soon)",
              ].map((line) => (
                <li key={line} className="flex items-start gap-2.5">
                  <IconCheck className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
            <Link
              href="/login"
              className="mt-8 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-3 text-sm font-semibold text-white transition hover:bg-teal-800"
            >
              Start 14-Day Free Trial
              <IconArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/demo"
              className="mt-2.5 block text-center text-xs font-semibold text-slate-500 transition hover:text-teal-700 hover:underline"
            >
              Pehle demo try karein →
            </Link>
          </div>
        </div>
      </section>

      {/* Final CTA Banner */}
      <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
        <div className="rounded-3xl bg-teal-800 px-6 py-10 text-center text-white shadow-xl sm:px-12 sm:py-14">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
            5 minute me check karo ki aapki library kaisi dikhegi
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm text-teal-100 sm:text-base">
            Demo me already 40 seats, 28 students (BPSC/SSC/NEET/Banking), shifts aur waiting list
            daali hui hai. Click karo, seat assign karo, WhatsApp reminder try karo.
          </p>
          <Link
            href="/demo"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-white px-7 py-3.5 text-sm font-bold text-teal-900 shadow transition hover:bg-teal-50"
          >
            Open Live Demo
            <IconArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 text-center sm:flex-row sm:px-6 sm:text-left">
          <div>
            <p className="text-sm font-bold text-slate-900">SeatSetu by Gps Labs</p>
            <p className="mt-0.5 text-xs text-slate-500">
              Built for self-study libraries in Patna — Musallahpur Hat, Boring Road & Kankarbagh.
            </p>
          </div>
          <div className="flex items-center gap-5 text-xs font-medium text-slate-600">
            <a href="#features" className="hover:text-teal-700">
              Features
            </a>
            <a href="#pricing" className="hover:text-teal-700">
              Pricing
            </a>
            <Link href="/demo" className="font-semibold text-teal-700 hover:underline">
              Live Demo
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
