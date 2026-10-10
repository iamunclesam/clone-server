import Link from "next/link";

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans">
      {/* Navigation */}
      <nav className="fixed top-0 w-full z-50 border-b border-slate-800/80 bg-slate-950/80 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-blue-600 flex items-center justify-center font-bold text-white text-xs shadow-xs">
              C
            </div>
            <span className="font-semibold text-sm tracking-tight text-white">Clone</span>
          </div>
          <div className="hidden md:flex items-center gap-6 text-sm text-slate-400">
            <a href="#employees" className="hover:text-white transition-colors">Employees</a>
            <a href="#integrations" className="hover:text-white transition-colors">Integrations</a>
            <a href="#security" className="hover:text-white transition-colors">Security</a>
            <a href="#faq" className="hover:text-white transition-colors">FAQ</a>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/login" className="text-sm text-slate-300 hover:text-white transition-colors px-3 py-1.5 font-medium">
              Sign in
            </Link>
            <Link
              href="/signup"
              className="text-sm bg-white text-slate-950 font-semibold px-4 py-1.5 rounded-lg hover:bg-slate-100 transition-colors shadow-xs"
            >
              Get started
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="pt-32 pb-24 px-6">
        <div className="max-w-4xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full border border-slate-800 bg-slate-900 text-xs text-slate-300 mb-8 font-medium">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            Early access — trusted by 500+ tech companies
          </div>
          <h1 className="text-5xl md:text-7xl font-bold tracking-tight leading-tight text-white mb-6">
            Autonomous AI employees.
            <br />
            <span className="text-blue-400">
              Integrated with your stack.
            </span>
            <br />
            Built for enterprise execution.
          </h1>
          <p className="text-lg md:text-xl text-slate-400 max-w-2xl mx-auto leading-relaxed mb-10">
            Provision dedicated executive leadership and functional AI teams with verified roles, shared memory, and cryptographic authority boundaries.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              href="/signup"
              className="px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm transition-all shadow-sm"
            >
              Create your organization →
            </Link>
            <a
              href="#workflow"
              className="px-6 py-3 rounded-xl border border-slate-800 bg-slate-900/60 hover:bg-slate-900 text-slate-300 font-medium text-sm transition-all"
            >
              View architecture
            </a>
          </div>
        </div>

        {/* Dashboard preview */}
        <div className="max-w-5xl mx-auto mt-16 relative">
          <div className="rounded-2xl border border-slate-800 bg-slate-900 overflow-hidden shadow-2xl">
            {/* Window bar */}
            <div className="flex items-center gap-2 px-4 h-9 border-b border-slate-800 bg-slate-950">
              <div className="w-2.5 h-2.5 rounded-full bg-slate-700" />
              <div className="w-2.5 h-2.5 rounded-full bg-slate-700" />
              <div className="w-2.5 h-2.5 rounded-full bg-slate-700" />
              <div className="flex-1 mx-4 h-5 rounded bg-slate-900 text-[10px] text-slate-400 flex items-center px-3 font-mono">
                app.clone.ai/overview
              </div>
            </div>
            {/* Preview content */}
            <div className="flex h-72">
              {/* Sidebar preview */}
              <div className="w-48 border-r border-slate-800 p-3 space-y-1 shrink-0 bg-slate-950/40">
                {["Overview", "AI Employees", "Teams", "Tasks", "Workflows", "Integrations", "Approvals", "Activity"].map((item, i) => (
                  <div
                    key={item}
                    className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium ${i === 0 ? "bg-slate-800 text-white" : "text-slate-400"}`}
                  >
                    <div className="w-2 h-2 rounded-full bg-slate-600" />
                    {item}
                  </div>
                ))}
              </div>
              {/* Main area preview */}
              <div className="flex-1 p-5 bg-slate-900/40">
                <div className="grid grid-cols-3 gap-3 mb-4">
                  {[
                    { label: "Active Teammates", value: "5", tag: "Online" },
                    { label: "Tasks in Flight", value: "3", tag: "Running" },
                    { label: "Pending Approvals", value: "2", tag: "Action Required" },
                  ].map((stat) => (
                    <div key={stat.label} className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5">
                      <div className="text-[11px] text-slate-400 mb-1 font-medium">{stat.label}</div>
                      <div className="text-xl font-bold text-white">{stat.value}</div>
                    </div>
                  ))}
                </div>
                <div className="space-y-2">
                  {[
                    { name: "Sarah Chen", role: "Chief Technology Officer", status: "Reviewing PR #142", dept: "Engineering" },
                    { name: "Maya Patel", role: "Chief Marketing Officer", status: "Drafting Launch Memo", dept: "Marketing" },
                    { name: "David Vance", role: "Chief Operating Officer", status: "Triaging Customer Backlog", dept: "Operations" },
                  ].map((emp) => (
                    <div key={emp.name} className="flex items-center justify-between p-2.5 rounded-lg border border-slate-800 bg-slate-950/50">
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-md bg-slate-800 text-slate-200 text-xs font-bold font-mono flex items-center justify-center shrink-0">
                          {emp.name.split(" ").map((n) => n[0]).join("")}
                        </div>
                        <div>
                          <div className="text-xs font-semibold text-white">{emp.name}</div>
                          <div className="text-[11px] text-slate-400">{emp.role}</div>
                        </div>
                      </div>
                      <span className="text-[11px] font-mono text-slate-400 bg-slate-900 px-2 py-0.5 rounded border border-slate-800">
                        {emp.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* AI Employee Roles */}
      <section id="employees" className="py-24 px-6 border-t border-slate-800">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold mb-4 text-white">Full-Stack Executive & Departmental Units</h2>
            <p className="text-slate-400 max-w-xl mx-auto text-sm leading-relaxed">
              Provision specialized AI employees with predefined scopes, spending boundaries, and authenticated operational tooling.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
            {[
              {
                icon: (
                  <svg className="w-5 h-5 text-blue-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
                  </svg>
                ),
                role: "Chief Technology Officer",
                dept: "Engineering",
                desc: "Architecture reviews, security incident triage, PR approval, and engineering velocity."
              },
              {
                icon: (
                  <svg className="w-5 h-5 text-indigo-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M11 3.055A9.001 9.001 0 1020.945 13H11V3.055z" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M20.488 9H15V3.512A9.025 9.025 0 0120.488 9z" />
                  </svg>
                ),
                role: "Chief Marketing Officer",
                dept: "Marketing",
                desc: "Brand positioning, multi-channel launch coordination, and growth metrics."
              },
              {
                icon: (
                  <svg className="w-5 h-5 text-emerald-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                ),
                role: "Chief Operating Officer",
                dept: "Operations",
                desc: "SLA compliance, cross-functional execution cadence, and support ticket sweeps."
              },
              {
                icon: (
                  <svg className="w-5 h-5 text-amber-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                ),
                role: "Chief Financial Officer",
                dept: "Finance",
                desc: "Cash burn monitoring, Stripe MRR auditing, and treasury expense limits."
              },
              {
                icon: (
                  <svg className="w-5 h-5 text-violet-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                ),
                role: "Chief of Staff",
                dept: "Executive",
                desc: "Founder priority tracking, daily briefings, and commitment reconciliation."
              },
              {
                icon: (
                  <svg className="w-5 h-5 text-cyan-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                  </svg>
                ),
                role: "Product Manager",
                dept: "Product",
                desc: "Backlog prioritization, Linear roadmap specs, and customer feature feedback."
              },
              {
                icon: (
                  <svg className="w-5 h-5 text-rose-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                  </svg>
                ),
                role: "DevOps Engineer",
                dept: "Engineering",
                desc: "Vercel deployments, preview builds, container logs, and health checks."
              },
              {
                icon: (
                  <svg className="w-5 h-5 text-teal-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                  </svg>
                ),
                role: "Customer Success Lead",
                dept: "Support",
                desc: "Inbound ticket resolution, client email correspondence, and issue triage."
              },
            ].map((e) => (
              <div key={e.role} className="rounded-xl border border-slate-800 bg-slate-900/60 p-5 hover:border-slate-700 transition-all">
                <div className="w-10 h-10 rounded-lg bg-slate-800 flex items-center justify-center mb-4">
                  {e.icon}
                </div>
                <div className="font-semibold text-sm text-white mb-0.5">{e.role}</div>
                <div className="text-[11px] font-mono text-blue-400 uppercase tracking-wider mb-2">{e.dept}</div>
                <div className="text-xs text-slate-400 leading-relaxed">{e.desc}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Workflow */}
      <section id="workflow" className="py-24 px-6 border-t border-slate-800">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold mb-4 text-white">Delegated Execution & Alignment Pipeline</h2>
            <p className="text-slate-400 max-w-xl mx-auto text-sm leading-relaxed">
              Assign a mandate to your executive team and observe autonomous cross-tool coordination under human-in-the-loop governance.
            </p>
          </div>
          <div className="relative">
            <div className="absolute left-6 top-0 bottom-0 w-px bg-slate-800" />
            {[
              { actor: "Founder", action: "Initiate quarterly product release and customer migration.", color: "bg-white text-slate-950" },
              { actor: "Product Lead", action: "Synthesizes requirements and opens sprint epics in Linear.", color: "bg-indigo-600 text-white" },
              { actor: "CTO", action: "Audits repository dependencies, sets CI bounds, and delegates pull requests.", color: "bg-blue-600 text-white" },
              { actor: "Software Engineer", action: "Implements bugfixes, validates test proofs in E2B sandbox.", color: "bg-cyan-600 text-white" },
              { actor: "Chief of Staff", action: "Updates operational ledger and posts briefings to Slack #leadership.", color: "bg-amber-600 text-white" },
              { actor: "Governance Guardrail", action: "Founder approval required before production release or treasury transfer.", color: "bg-emerald-600 text-white" },
            ].map((step, i) => (
              <div key={i} className="flex items-start gap-4 mb-6 relative pl-12">
                <div className={`absolute left-3.5 top-1 w-5 h-5 rounded-full ${step.color} flex items-center justify-center text-[10px] font-bold shrink-0 -translate-x-1/2 shadow-xs`}>
                  {i + 1}
                </div>
                <div className="flex-1 border border-slate-800 rounded-xl p-4 bg-slate-900/60">
                  <div className="text-xs text-slate-400 font-semibold mb-1">{step.actor}</div>
                  <div className="text-sm text-slate-200">{step.action}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Integrations */}
      <section id="integrations" className="py-24 px-6 border-t border-slate-800">
        <div className="max-w-5xl mx-auto text-center">
          <h2 className="text-3xl md:text-4xl font-bold mb-4 text-white">Production Integrations</h2>
          <p className="text-slate-400 max-w-xl mx-auto mb-12 text-sm leading-relaxed">
            Teammates authenticate via standard OAuth 2.0 with AES-256-GCM encrypted tokens and granular capability scopes.
          </p>
          <div className="flex flex-wrap justify-center gap-2.5">
            {["GitHub", "Slack", "Gmail", "Notion", "Linear", "Google Calendar", "HubSpot", "Stripe", "Intercom", "Vercel", "Sentry", "Discord", "Zendesk", "E2B Sandbox"].map((app) => (
              <div key={app} className="px-4 py-2 rounded-lg border border-slate-800 bg-slate-900 text-xs font-medium text-slate-300 hover:border-slate-700 transition-all">
                {app}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Security */}
      <section id="security" className="py-24 px-6 border-t border-slate-800">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold mb-4 text-white">Cryptographic Security & Verification</h2>
            <p className="text-slate-400 max-w-xl mx-auto text-sm leading-relaxed">
              Every sensitive action is protected by human founder gates, verifiable cryptographic ledger signatures, and strict tenant boundaries.
            </p>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            {[
              {
                icon: (
                  <svg className="w-5 h-5 text-blue-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                  </svg>
                ),
                title: "Granular Authority Scopes",
                desc: "Configure read, write, and execute permissions individually per employee. Scope boundaries prevent tool cross-talk."
              },
              {
                icon: (
                  <svg className="w-5 h-5 text-emerald-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                  </svg>
                ),
                title: "Human Founder Gates",
                desc: "High-risk tool invocations pause execution and await explicit founder approval before continuing."
              },
              {
                icon: (
                  <svg className="w-5 h-5 text-indigo-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
                  </svg>
                ),
                title: "Cryptographic Audit Logs",
                desc: "Every tool invocation and decision is signed and indexed with actor ID, timestamp, and verification hash."
              },
              {
                icon: (
                  <svg className="w-5 h-5 text-amber-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5m3 0v-4a1 1 0 011-1h2a1 1 0 011 1v4m-4 0h4" />
                  </svg>
                ),
                title: "Company Isolation",
                desc: "Multi-tenant architecture enforces strict data isolation across company workspaces and memory databases."
              },
              {
                icon: (
                  <svg className="w-5 h-5 text-rose-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
                  </svg>
                ),
                title: "AES-256 Token Encryption",
                desc: "OAuth tokens are encrypted at rest with hardware-backed encryption keys and never exposed in frontend code."
              },
              {
                icon: (
                  <svg className="w-5 h-5 text-teal-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                  </svg>
                ),
                title: "Zero Placeholders",
                desc: "Live APIs, real Solana testnet settlement, real background schedulers, and verified event triggers."
              },
            ].map((item) => (
              <div key={item.title} className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
                <div className="w-9 h-9 rounded-lg bg-slate-800 flex items-center justify-center mb-3">
                  {item.icon}
                </div>
                <div className="font-semibold text-sm text-white mb-1.5">{item.title}</div>
                <div className="text-xs text-slate-400 leading-relaxed">{item.desc}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="py-24 px-6 border-t border-slate-800">
        <div className="max-w-2xl mx-auto">
          <h2 className="text-3xl font-bold text-center mb-12 text-white">Frequently Asked Questions</h2>
          <div className="space-y-4">
            {[
              { q: "How do AI employees access our internal tools?", a: "AI employees connect through standard OAuth 2.0. Each employee is assigned only the specific permission scopes required for their role, and tokens are encrypted with AES-256-GCM." },
              { q: "Can an employee act without permission?", a: "No. High-risk operations such as code deployments, financial transactions, or external emails are automatically trapped in human approval queues." },
              { q: "How does onboarding work?", a: "Onboarding sets up your workspace as an active company: you specify your domain, link your GitHub repository, connect operational services, and deploy an executive team." },
              { q: "What LLM backends are supported?", a: "Clone utilizes high-performance models including Anthropic Claude, OpenAI GPT-4o, and Mistral with structured tool-calling pipelines." },
            ].map((item) => (
              <details key={item.q} className="group border border-slate-800 rounded-xl bg-slate-900/40 overflow-hidden">
                <summary className="flex items-center justify-between px-5 py-4 cursor-pointer text-sm font-medium text-slate-200 hover:bg-slate-900 transition-colors list-none">
                  {item.q}
                  <svg className="w-4 h-4 text-slate-500 group-open:rotate-180 transition-transform shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                  </svg>
                </summary>
                <div className="px-5 pb-4 text-xs text-slate-400 leading-relaxed border-t border-slate-800/60 pt-3">
                  {item.a}
                </div>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-24 px-6 border-t border-slate-800">
        <div className="max-w-2xl mx-auto text-center">
          <h2 className="text-4xl font-bold mb-4 text-white">Launch your AI organization</h2>
          <p className="text-slate-400 mb-8 text-sm">Deploy your product workspace and configure your executive team in minutes.</p>
          <Link
            href="/signup"
            className="inline-flex items-center gap-2 px-8 py-3.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm transition-all shadow-sm"
          >
            Create organization →
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-800 py-8 px-6 bg-slate-950">
        <div className="max-w-5xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-5 h-5 rounded bg-blue-600 flex items-center justify-center font-bold text-white text-[10px]">
              C
            </div>
            <span className="text-sm font-semibold text-white">Clone</span>
          </div>
          <div className="text-xs text-slate-500 font-mono">
            © 2026 Clone AI Inc. All rights reserved.
          </div>
          <div className="flex gap-4 text-xs text-slate-400">
            <a href="#" className="hover:text-white transition-colors">Privacy</a>
            <a href="#" className="hover:text-white transition-colors">Terms</a>
            <a href="#" className="hover:text-white transition-colors">Security</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
