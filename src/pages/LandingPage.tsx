import React from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { motion } from "motion/react";
import { Zap } from "lucide-react";
import { useAuth } from "../App";
import { cn } from "../lib/utils";
import { LanguageToggle, useT } from "../lib/language";
import { Both } from "../lib/both";
import { MOCK_AGENTS } from "../services/aiService";
import { appEnv } from "../config/env";

export default function LandingPage() {
  const t = useT();
  const { user, isDemoMode, toggleDemoMode } = useAuth();
  const navigate = useNavigate();

  const features = [
    {
      title: t("Explainable matching", "Αντιστοίχιση με εξήγηση"),
      description: t(
        "People whose skills complement yours, at your stage and commitment — with the reason behind every score.",
        "Άνθρωποι που συμπληρώνουν τις δεξιότητές σου, στο ίδιο στάδιο και με την ίδια δέσμευση — με τον λόγο πίσω από κάθε σκορ.",
      ),
    },
    {
      title: t("Mentor Ecosystem", "Οικοσύστημα μεντόρων"),
      description: t(
        "Access a curated network of experienced advisors and industry experts to guide your venture.",
        "Πρόσβαση σε επιλεγμένο δίκτυο έμπειρων συμβούλων και ειδικών του κλάδου για να καθοδηγήσουν το εγχείρημά σου.",
      ),
    },
    {
      title: t("Thematic Communities", "Θεματικές κοινότητες"),
      description: t(
        "Join industry-specific hubs to discuss trends, share insights, and find collaborators.",
        "Μπες σε κόμβους ανά κλάδο για τάσεις, γνώσεις και συνεργάτες.",
      ),
    },
    {
      title: t("Progress Tracking", "Παρακολούθηση προόδου"),
      description: t(
        "Set milestones and track your startup's development with structured collaboration tools.",
        "Όρισε ορόσημα και παρακολούθησε την εξέλιξη της startup σου με εργαλεία συνεργασίας.",
      ),
    },
  ];

  // Product facts a visitor can verify in the app itself — no invented traction numbers.
  const stats = [
    { label: t("Questions in the fit check", "Ερωτήσεις στο fit check"), value: "5" },
    { label: t("Compatibility dimensions, each explained", "Διαστάσεις συμβατότητας, καθεμία με εξήγηση"), value: "5" },
    { label: t("AI specialists for founders", "Ειδικοί AI για ιδρυτές"), value: String(MOCK_AGENTS.length) },
    { label: t("Languages, switch any time", "Γλώσσες, αλλάζεις όποτε θέλεις"), value: "2" },
  ];

  return (
    <div className="min-h-screen bg-white selection:bg-stone-900 selection:text-white">
      {/* Navigation */}
      <nav className="fixed top-0 w-full z-50 bg-white/80 backdrop-blur-md border-b border-stone-100">
        <div className="max-w-7xl mx-auto px-2.5 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-2 sm:gap-3 min-h-[3.88rem] py-[0.68rem]">
            <div className="flex items-center gap-2 shrink-0">
              <div className="w-8 h-8 bg-stone-900 rounded-lg flex items-center justify-center">
                <Zap className="w-5 h-5 text-white" />
              </div>
              <span className="hidden min-[420px]:inline text-base font-medium text-stone-900 tracking-tight">
                CoFounderBay
              </span>
            </div>

            <div className="hidden md:flex items-center gap-6 lg:gap-8">
              <a
                href="#features"
                className="text-sm font-medium text-stone-500 hover:text-stone-900 transition-colors"
              >
                {t("Features", "Λειτουργίες")}
              </a>
              <NavLink
                to="/quiz"
                className="text-sm font-medium text-stone-500 hover:text-stone-900 transition-colors"
              >
                {t("Fit check", "Fit check")}
              </NavLink>
              <a
                href="#how-it-works"
                className="text-sm font-medium text-stone-500 hover:text-stone-900 transition-colors"
              >
                {t("How it Works", "Πώς λειτουργεί")}
              </a>
              <a
                href="#communities"
                className="text-sm font-medium text-stone-500 hover:text-stone-900 transition-colors"
              >
                {t("Communities", "Κοινότητες")}
              </a>
              <NavLink
                to="/pricing"
                className="text-sm font-medium text-stone-500 hover:text-stone-900 transition-colors"
              >
                {t("Pricing", "Πλάνα")}
              </NavLink>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-1.5 sm:gap-2 shrink min-w-0">
              <LanguageToggle />
              {isDemoMode ? (
                <div className="flex items-center gap-1.5 sm:gap-2.5">
                  <button
                    type="button"
                    data-ui="button"
                    onClick={() => toggleDemoMode(false)}
                    className="min-h-11 px-2.5 sm:px-3 whitespace-nowrap text-xs sm:text-sm font-semibold text-stone-700 hover:text-stone-900 transition-colors"
                  >
                    <span className="sm:hidden">{t("Exit", "Έξοδος")}</span>
                    <span className="hidden sm:inline">{t("Exit demo", "Έξοδος από τη δοκιμαστική λειτουργία")}</span>
                  </button>
                  <NavLink
                    to="/dashboard"
                    data-ui="button"
                    className="inline-flex min-h-11 items-center justify-center bg-stone-900 text-white px-3 sm:px-4 rounded-lg text-xs sm:text-sm font-semibold hover:bg-stone-800 transition-colors whitespace-nowrap"
                  >
                    <span className="sm:hidden">{t("Dashboard", "Πίνακας")}</span>
                    <span className="hidden sm:inline">{t("Go to dashboard", "Πίνακας ελέγχου")}</span>
                  </NavLink>
                </div>
              ) : user ? (
                <div className="flex items-center gap-2 sm:gap-4">
                  <NavLink
                    to="/dashboard"
                    data-ui="button"
                    className="inline-flex min-h-11 items-center justify-center bg-stone-900 text-white px-3.5 sm:px-4 rounded-lg text-xs sm:text-sm font-semibold hover:bg-stone-800 transition-colors whitespace-nowrap"
                  >
                    {t("Go to dashboard", "Πίνακας ελέγχου")}
                  </NavLink>
                </div>
              ) : (
                <>
                  <button
                    type="button"
                    data-ui="button"
                    onClick={() => {
                      toggleDemoMode(true);
                      navigate("/dashboard");
                    }}
                    className="inline-flex min-h-11 items-center justify-center px-2.5 sm:px-3 text-xs sm:text-sm font-medium text-stone-600 hover:text-stone-900 transition-colors whitespace-nowrap"
                  >
                    {t("Demo", "Demo")}
                  </button>
                  <NavLink
                    to="/login"
                    data-ui="button"
                    className="inline-flex min-h-11 items-center justify-center px-2.5 sm:px-3 text-xs sm:text-sm font-medium text-stone-600 hover:text-stone-900 whitespace-nowrap"
                  >
                    {t("Log in", "Είσοδος")}
                  </NavLink>
                  <NavLink
                    to="/signup"
                    data-ui="button"
                    className="inline-flex min-h-11 items-center justify-center bg-stone-900 text-white px-3 sm:px-4 rounded-lg text-xs sm:text-sm font-semibold hover:bg-stone-800 transition-colors whitespace-nowrap"
                  >
                    {t("Get Started", "Ξεκίνα")}
                  </NavLink>
                </>
              )}
            </div>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="relative pt-32 pb-20 lg:pt-48 lg:pb-32 overflow-hidden">
        <div className="max-w-7xl mx-auto px-2 sm:px-6 lg:px-8 relative z-10">
          <div className="text-center max-w-4xl mx-auto">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
            >
              <p className="text-xs font-medium text-stone-500 mb-4">
                {t("60 seconds · no account needed", "60 δευτερόλεπτα · χωρίς λογαριασμό")}
              </p>
              <h1 className="text-[1.18125rem] sm:text-[1.4175rem] lg:text-[1.7325rem] font-semibold text-stone-900 tracking-tight leading-[1.18] mb-5">
                {t("Find the right partners and build your startup", "Βρες τους κατάλληλους συνεργάτες και χτίσε τη startup σου")}{" "}
                <span className="text-stone-400 italic font-normal">{t("in one place.", "σε έναν χώρο.")}</span>
              </h1>
              <p className="text-sm sm:text-base md:text-lg text-stone-500 leading-relaxed mb-8 max-w-2xl mx-auto">
                {t(
                  "Five questions capture your skills, goals, stage and availability. Match with co-founders and mentors with explained scores, then run your milestones, fundraising and next steps alongside the assistant.",
                  "Πέντε ερωτήσεις αποτυπώνουν δεξιότητες, στόχους, στάδιο και διαθεσιμότητα. Συνδέεσαι με συνιδρυτές και μέντορες με τεκμηριωμένο σκορ και προχωράς ορόσημα, χρηματοδότηση και επόμενα βήματα μαζί με τον βοηθό.",
                )}
              </p>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5 mt-4 w-full max-w-xl mx-auto">
                <NavLink
                  to="/quiz"
                  className="w-full sm:w-auto min-h-11 bg-stone-900 text-white px-5 rounded-lg text-sm font-semibold hover:bg-stone-800 transition-colors inline-flex items-center justify-center"
                >
                  {t("Take the fit check", "Κάνε το fit check")}
                </NavLink>
                <button
                  type="button"
                  onClick={() => {
                    toggleDemoMode(true);
                    navigate("/dashboard");
                  }}
                  className="w-full sm:w-auto min-h-11 px-5 rounded-lg text-sm font-medium text-stone-700 hover:text-stone-900 bg-stone-100/80 hover:bg-stone-200/70 transition-colors"
                >
                  {t("Try the demo", "Δοκίμασε το demo")}
                </button>
                <a
                  href="#features"
                  className="w-full sm:w-auto min-h-11 px-4 rounded-lg text-sm font-medium text-stone-500 hover:text-stone-900 inline-flex items-center justify-center transition-colors"
                >
                  {t("See the features", "Δες τις λειτουργίες")}
                </a>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Stats Section */}
      <section className="py-10 bg-stone-50/75">
        <div className="max-w-7xl mx-auto px-2 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 md:gap-12 text-center">
            {stats.map((stat, i) => (
              <div
                key={i}
                className="flex flex-col items-center justify-center gap-1.5"
              >
                <div className="text-xl font-semibold tabular-nums text-stone-900">
                  {stat.value}
                </div>
                <div className="text-xs text-stone-500 font-medium">
                  {stat.label}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* This week: person, session, operator — one glance */}
      <section className="py-12 md:py-16">
        <div className="max-w-7xl mx-auto px-2 sm:px-6 lg:px-8">
          <p className="text-xs font-medium text-stone-400 tracking-wide mb-4">
            <Both en="How it works, in three steps" el="Πώς λειτουργεί, σε τρία βήματα" />
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              {
                n: "1",
                to: "/quiz",
                title: t("Take the fit check", "Κάνε το fit check"),
                body: t(
                  "Five questions, no account needed. They capture skills, what you look for, stage, commitment and working hours — the exact fields matching scores.",
                  "Πέντε ερωτήσεις, χωρίς λογαριασμό. Καταγράφουν δεξιότητες, τι αναζητάς, στάδιο, δέσμευση και ώρες εργασίας — ακριβώς τα πεδία που βαθμολογεί η αντιστοίχιση.",
                ),
                dark: false,
              },
              {
                n: "2",
                to: "/signup",
                title: t("See who fits, and why", "Δες ποιοι ταιριάζουν, και γιατί"),
                body: t(
                  "Matches ranks members across five dimensions and explains every score in plain words. Save people, send a connection request, start a conversation.",
                  "Οι Αντιστοιχίσεις κατατάσσουν μέλη σε πέντε διαστάσεις και εξηγούν κάθε σκορ με απλά λόγια. Αποθήκευσε άτομα, στείλε αίτημα σύνδεσης, ξεκίνα συνομιλία.",
                ),
                dark: false,
              },
              {
                n: "3",
                to: "/signup",
                title: t("Build with your team", "Χτίσε με την ομάδα σου"),
                body: t(
                  "Private messages, milestones, a shared workspace, fundraising tools and AI specialists — everything in one place, in English or Greek.",
                  "Ιδιωτικά μηνύματα, ορόσημα, κοινός χώρος εργασίας, εργαλεία χρηματοδότησης και ειδικοί AI — όλα σε ένα μέρος, στα ελληνικά ή στα αγγλικά.",
                ),
                dark: true,
              },
            ].map((step) => (
              <NavLink
                key={step.n}
                to={step.to}
                className={cn(
                  "block text-left rounded-xl p-5 transition-all",
                  step.dark ? "bg-stone-900 text-white hover:bg-stone-800 shadow-sm" : "bg-stone-50/90 hover:bg-stone-100/80",
                )}
              >
                <span className="block text-xs font-medium text-stone-400 mb-3">
                  {t(`Step ${step.n}`, `Βήμα ${step.n}`)}
                </span>
                <p className={cn("text-sm font-semibold", step.dark ? "text-white" : "text-stone-900")}>{step.title}</p>
                <p className={cn("text-xs mt-1.5 leading-relaxed", step.dark ? "text-stone-400" : "text-stone-500")}>{step.body}</p>
              </NavLink>
            ))}
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-16 md:py-24 lg:py-32">
        <div className="max-w-7xl mx-auto px-2 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-20">
            <h2 className="text-lg font-medium text-stone-900 tracking-tight mb-4">
              {t("Not just another social network.", "Όχι άλλο ένα κοινωνικό δίκτυο.")}
            </h2>
            <p className="text-sm sm:text-base lg:text-lg text-stone-500">
              {t(
                "We've replaced random networking with structured discovery and explainable matching logic designed for the startup world.",
                "Αντικαταστήσαμε την τυχαία δικτύωση με δομημένη εξερεύνηση και εξηγήσιμη λογική αντιστοίχισης, φτιαγμένη για τον κόσμο των startup.",
              )}
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-5">
            {features.map((feature, i) => (
              <motion.div
                key={i}
                whileHover={{ y: -3 }}
                className="p-6 rounded-xl bg-stone-50/80 hover:bg-stone-100/70 transition-all"
              >
                <h3 className="text-base font-semibold text-stone-900 mb-2">
                  {feature.title}
                </h3>
                <p className="text-stone-500 text-xs sm:text-sm leading-relaxed">
                  {feature.description}
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Communities Section */}
      <section id="communities" className="py-16 md:py-24 bg-stone-50">
        <div className="max-w-7xl mx-auto px-2 sm:px-6 lg:px-8">
          <div className="flex flex-col lg:flex-row items-center gap-8 md:gap-16">
            <div className="lg:w-1/2 space-y-6">
              <h2 className="text-2xl sm:text-3xl font-semibold text-stone-900 tracking-tight">
                {t("Industry-specific", "Κόμβοι startup")} <br />
                <span className="text-stone-400 font-normal">{t("Startup Hubs.", "ανά κλάδο.")}</span>
              </h2>
              <p className="text-sm sm:text-base text-stone-500 leading-relaxed">
                {t(
                  "Join deep-tech, fintech, or sustainability communities to find partners who share your domain expertise and passion.",
                  "Μπες σε κοινότητες deep-tech, fintech ή βιωσιμότητας για να βρεις συνεργάτες με την ίδια εξειδίκευση και πάθος.",
                )}
              </p>
              <div className="flex flex-wrap gap-2">
                {[
                  "#fintech",
                  "#ai-ml",
                  "#saas",
                  "#healthtech",
                  "#web3",
                  "#sustainability",
                ].map((tag) => (
                  <span
                    key={tag}
                    className="px-2.5 py-1 bg-white rounded-md text-xs font-medium text-stone-600"
                  >
                    {tag}
                  </span>
                ))}
              </div>
              <NavLink
                to="/communities"
                className="inline-flex items-center text-sm text-stone-900 font-medium hover:underline transition-colors"
              >
                {t("Explore all communities", "Εξερεύνηση όλων των κοινοτήτων")}
              </NavLink>
            </div>
            <div className="lg:w-1/2 grid grid-cols-1 sm:grid-cols-2 gap-4 w-full">
              {[
                { title: t("Growth Hub", "Κόμβος ανάπτυξης"), body: t("Acquisition, retention and pricing experiments, discussed with numbers.", "Απόκτηση πελατών, διατήρηση και πειράματα τιμολόγησης, με αριθμούς.") },
                { title: t("Founder Lounge", "Στέκι ιδρυτών"), body: t("Ask anything about the first year of a company — honest answers from people living it.", "Ρώτα οτιδήποτε για τον πρώτο χρόνο μιας εταιρείας — ειλικρινείς απαντήσεις από ανθρώπους που το ζουν.") },
                { title: t("AI Builders", "Δημιουργοί AI"), body: t("Models, evaluation, costs and what actually ships to customers.", "Μοντέλα, αξιολόγηση, κόστη και τι φτάνει πραγματικά στους πελάτες.") },
                { title: t("Global Scale", "Διεθνής επέκταση"), body: t("Entering new markets, remote teams and working across time zones.", "Είσοδος σε νέες αγορές, απομακρυσμένες ομάδες και δουλειά σε διαφορετικές ζώνες ώρας.") },
              ].map((hub) => (
                <NavLink key={hub.title} to="/communities" className="block text-left bg-white rounded-xl shadow-[0_1px_3px_rgba(28,25,23,0.05)] p-5 hover:shadow-md transition-all">
                  <div className="font-semibold text-stone-900 text-sm">{hub.title}</div>
                  <p className="text-xs text-stone-500 mt-1.5 leading-relaxed">{hub.body}</p>
                </NavLink>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Trust Section */}
      <section
        id="how-it-works"
        className="py-16 md:py-24 bg-stone-900 text-white overflow-hidden relative"
      >
        <div className="max-w-7xl mx-auto px-2 sm:px-6 lg:px-8 relative z-10">
          <div className="grid lg:grid-cols-2 gap-8 md:gap-16 items-center">
            <div>
              <h2 className="text-lg sm:text-xl lg:text-2xl font-medium tracking-tight mb-6">
                {t("The ecosystem for", "Το οικοσύστημα για")}{" "}
                <span className="text-stone-400 italic">{t("serious", "σοβαρούς")}</span> {t("builders.", "δημιουργούς.")}
              </h2>
              <ul className="space-y-4">
                {[
                  t("Verified profiles and trust indicators", "Επαληθευμένα προφίλ και δείκτες εμπιστοσύνης"),
                  t("Explainable compatibility scoring", "Εξηγήσιμη βαθμολογία συμβατότητας"),
                  t("Secure, private collaboration spaces", "Ασφαλείς, ιδιωτικοί χώροι συνεργασίας"),
                  t("Multi-tenant ready for organizations", "Έτοιμο για οργανισμούς (multi-tenant)"),
                ].map((item, i) => (
                  <li key={i} className="text-xs sm:text-sm md:text-base text-stone-300">
                    {item}
                  </li>
                ))}
              </ul>
              <div className="mt-10">
                <NavLink
                  to="/signup"
                  className="inline-flex items-center bg-white text-stone-900 px-6 py-3 rounded-lg text-sm font-semibold hover:bg-stone-100 transition-colors shrink-0"
                >
                  {t("Join the Ecosystem", "Εγγραφή στο οικοσύστημα")}
                </NavLink>
              </div>
            </div>
            <div className="relative w-full max-w-full sm:max-w-md mx-auto lg:max-w-none">
              <div className="bg-stone-800/80 rounded-xl p-5 sm:p-6 space-y-5 relative z-10 w-full">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-medium text-stone-400">
                      {t("Explainable match preview", "Παράδειγμα εξηγήσιμης αντιστοίχισης")}
                    </p>
                    <p className="text-base font-semibold text-white mt-1">
                      {t("Product Founder ↔ Technical Co-Founder", "Product Founder ↔ Technical Co-Founder")}
                    </p>
                  </div>
                  <div className="rounded-md bg-stone-900/90 px-3 py-1.5 text-right shrink-0">
                    <div className="text-lg font-semibold font-mono tabular-nums text-emerald-400 leading-none">92%</div>
                    <div className="text-[10px] text-stone-400 mt-0.5">{t("Fit score", "Συμβατότητα")}</div>
                  </div>
                </div>

                <div className="space-y-3">
                  {[
                    { label: t("Skills complementarity", "Συμπληρωματικότητα δεξιοτήτων"), pct: 95 },
                    { label: t("Stage & commitment alignment", "Ευθυγράμμιση σταδίου & δέσμευσης"), pct: 90 },
                    { label: t("Working hours overlap (7h/day)", "Κοινές ώρες εργασίας (7ώ/ημέρα)"), pct: 88 },
                  ].map((axis) => (
                    <div key={axis.label} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-stone-300">{axis.label}</span>
                        <span className="font-mono tabular-nums text-stone-200 font-medium">{axis.pct}%</span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-stone-700/80 overflow-hidden">
                        <div className="h-full rounded-full bg-stone-200" style={{ width: `${axis.pct}%` }} />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="rounded-md bg-stone-900/70 p-3.5 text-xs text-stone-300 leading-relaxed">
                  {t(
                    "First conversation prompt: Compare your MVP architecture assumptions and agree on a 30-day sprint milestone.",
                    "Πρώτη συζήτηση: Συγκρίνετε τις υποθέσεις αρχιτεκτονικής του MVP και συμφωνήστε σε ένα ορόσημο 30 ημερών.",
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section id="pricing" className="py-16 md:py-24">
        <div className="max-w-5xl mx-auto px-2 sm:px-6 lg:px-8 text-center">
          <div className="p-8 md:p-12 lg:p-16 rounded-2xl bg-stone-100/75 relative overflow-hidden">
            <div className="relative z-10">
              <h2 className="text-2xl sm:text-3xl font-semibold text-stone-900 tracking-tight mb-4">
                {t("Ready to find your", "Ώρα να βρεις τον")} <br />
                {t("next co-founder?", "συνιδρυτή σου;")}
              </h2>
              <p className="text-sm sm:text-base text-stone-500 mb-8 max-w-2xl mx-auto">
                {t(
                  "Create your profile in two minutes. The fit check, matches and messaging are free; paid plans add more when you need it.",
                  "Δημιούργησε το προφίλ σου σε δύο λεπτά. Το fit check, οι αντιστοιχίσεις και τα μηνύματα είναι δωρεάν· τα πλάνα επί πληρωμή προσθέτουν περισσότερα όταν τα χρειαστείς.",
                )}
              </p>
              <NavLink
                to="/signup"
                className="bg-stone-900 text-white px-6 py-3 rounded-lg text-sm font-semibold hover:bg-stone-800 transition-colors inline-flex items-center"
              >
                {t("Create Your Profile", "Δημιουργία προφίλ")}
              </NavLink>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-white border-t border-stone-100 py-20">
        <div className="max-w-7xl mx-auto px-2 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-4 gap-12 mb-20">
            <div className="col-span-2">
              <div className="flex items-center gap-2 mb-6">
                <div className="w-8 h-8 bg-stone-900 rounded-lg flex items-center justify-center">
                  <Zap className="w-5 h-5 text-white" />
                </div>
                <span className="text-lg font-medium text-stone-900 tracking-tight">
                  CoFounderBay
                </span>
              </div>
              <p className="text-sm sm:text-base text-stone-500 max-w-xs leading-relaxed">
                {t(
                  "The modern startup ecosystem platform designed to reduce founder risk and team formation risk.",
                  "Η σύγχρονη πλατφόρμα οικοσυστήματος startup, σχεδιασμένη να μειώνει τον κίνδυνο του ιδρυτή και της συγκρότησης ομάδας.",
                )}
              </p>
            </div>
            <div>
              <h4 className="font-medium text-stone-900 mb-6 text-xs tracking-wide">
                {t("Platform", "Πλατφόρμα")}
              </h4>
              <ul className="space-y-4 text-sm text-stone-500">
                <li>
                  <NavLink
                    to="/quiz"
                    className="hover:text-stone-900 transition-colors"
                  >
                    {t("Fit check", "Fit check")}
                  </NavLink>
                </li>
                <li>
                  <NavLink
                    to="/matches"
                    className="hover:text-stone-900 transition-colors"
                  >
                    {t("Matching Engine", "Μηχανή αντιστοίχισης")}
                  </NavLink>
                </li>
                <li>
                  <NavLink
                    to="/mentors"
                    className="hover:text-stone-900 transition-colors"
                  >
                    {t("Mentor Network", "Δίκτυο μεντόρων")}
                  </NavLink>
                </li>
                <li>
                  <NavLink
                    to="/communities"
                    className="hover:text-stone-900 transition-colors"
                  >
                    {t("Communities", "Κοινότητες")}
                  </NavLink>
                </li>
                <li>
                  <NavLink
                    to="/discovery"
                    className="hover:text-stone-900 transition-colors"
                  >
                    {t("Discovery", "Εξερεύνηση")}
                  </NavLink>
                </li>
              </ul>
            </div>
            <div>
              <h4 className="font-medium text-stone-900 mb-6 text-xs tracking-wide">
                {t("Company", "Εταιρεία")}
              </h4>
              <ul className="space-y-4 text-sm text-stone-500">
                <li>
                  <a
                    href="#how-it-works"
                    className="hover:text-stone-900 transition-colors"
                  >
                    {t("About Us", "Σχετικά")}
                  </a>
                </li>
                <li>
                  <NavLink
                    to="/legal"
                    className="hover:text-stone-900 transition-colors"
                  >
                    {t("Privacy Policy", "Πολιτική απορρήτου")}
                  </NavLink>
                </li>
                <li>
                  <NavLink
                    to="/legal"
                    className="hover:text-stone-900 transition-colors"
                  >
                    {t("Terms of Service", "Όροι χρήσης")}
                  </NavLink>
                </li>
                <li>
                  <NavLink
                    to="/pricing"
                    className="hover:text-stone-900 transition-colors"
                  >
                    {t("Pricing", "Πλάνα")}
                  </NavLink>
                </li>
                <li>
                  <a
                    href={`mailto:${appEnv.legal.supportEmail}`}
                    className="hover:text-stone-900 transition-colors"
                  >
                    {t("Contact", "Επικοινωνία")}
                  </a>
                </li>
              </ul>
            </div>
          </div>
          <div className="pt-8 border-t border-stone-100 flex flex-col md:flex-row justify-between items-center gap-4">
            <p className="text-xs text-stone-400">
              © {new Date().getFullYear()} {appEnv.legal.entity}. {t("All rights reserved.", "Με την επιφύλαξη παντός δικαιώματος.")}
            </p>
            <div className="flex items-center gap-4 text-xs text-stone-400">
              <LanguageToggle className="min-h-9" />
              <a href={`mailto:${appEnv.legal.supportEmail}`} className="hover:text-stone-900 transition-colors">{appEnv.legal.supportEmail}</a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
