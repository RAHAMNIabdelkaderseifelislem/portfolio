// One-shot (idempotent) migration of data/content.json from schema v1 to v2.
// Run: node scripts/migrate-data.mjs
// Documented in README ("Migration"). Safe to re-run: seeds are only added
// when the corresponding collection is empty, and migrateContent is idempotent.

import { readFileSync, writeFileSync } from "node:fs";
import { migrateContent } from "../lib/migrate.js";
import { slugify } from "../lib/slug.js";

const path = new URL("../data/content.json", import.meta.url);
const raw = JSON.parse(readFileSync(path, "utf8"));

// --- identity updates (institution name corrected everywhere by migrateContent) ---
raw.profile = {
  ...raw.profile,
  name: "AbdElKader Seif El Islem Rahmani",
  kicker: "AI Researcher & Engineer",
  headline: "Researching how intelligent systems improve. Building the systems that make it possible.",
  defaultTheme: "midnight-editorial",
  intro:
    "AI researcher and engineer exploring autonomous and self-improving agents while developing practical AI systems for real-world applications.",
  researchFocus:
    "Generative AI methods for autonomous agents and self-improvement behavior — PhD in Computer Science (Artificial Intelligence), University of Naama – Salhi Ahmed.",
  researchAreas:
    "Generative AI, agentic AI, self-improving agents, cognitive architectures, continual learning, catastrophic forgetting, knowledge retention, context recognition, meta-reflection, and the reliability and evaluation of intelligent agents.",
};

// --- evidence-based seeds (no invented links, metrics or records) ---
if (!Array.isArray(raw.projects) || raw.projects.length === 0) {
  raw.projects = [
    {
      slug: "systelium-ai-platform",
      name: "Systelium AI Platform",
      category: "production",
      status: "in-production",
      visibility: "public",
      featured: true,
      description:
        "Production AI platform for a French client: enterprise document workflows on FastAPI, PostgreSQL, async processing and microservices, with Google Gemini integrated into production workflows. Sole technical owner from prototype to production.",
      problem: "Enterprise workflows with heavy manual document handling.",
      motivation: "Replace manual document handling with a dependable AI-assisted platform that survives real production use.",
      role: "Lead AI Engineer (freelance), sole technical owner",
      contributions: "Architecture and implementation end-to-end: backend (FastAPI, PostgreSQL), async processing, microservices, Docker deployment, CI/CD, and production Gemini integration.",
      architecture:
        "FastAPI services backed by PostgreSQL, asynchronous processing workers, containerised with Docker and shipped through CI/CD. Gemini is called inside production workflows behind the platform's own API boundary.",
      technologies: ["Python", "FastAPI", "PostgreSQL", "Docker", "CI/CD", "Google Gemini", "Microservices"],
      results: "70+ production releases, 99.9% uptime on the platform, and around 70% less manual effort in the workflows it covers — the figures recorded for this engagement.",
      screenshots: [], diagrams: [], githubUrl: "", deploymentUrl: "", docsUrl: "",
      tags: ["LLM applications", "production AI", "backend architecture"],
      nonDeployedException: "",
    },
    {
      slug: "agritechly-plant-disease-detection",
      name: "AgriTechly Plant Disease Detection",
      category: "production",
      status: "archived",
      visibility: "public",
      featured: false,
      description:
        "Deep-learning system for plant disease detection, carried through the full ML workflow: data preparation, training, evaluation, optimisation and deployment.",
      problem: "Detecting plant disease reliably enough to be useful in practice, not just in a notebook.",
      motivation: "A complete, measurable ML pipeline rather than a one-off model demo.",
      role: "Deep Learning Engineer",
      contributions: "End-to-end ML workflow: data prep, model training, evaluation, optimisation and deployment.",
      architecture: "Deep-learning models served after an evaluation and optimisation stage; exact serving stack not specified in the public record.",
      technologies: ["Deep Learning", "Python"],
      results: "Recorded outcomes for the engagement: +15% model accuracy and −20% inference latency against the earlier baseline.",
      screenshots: [], diagrams: [], githubUrl: "", deploymentUrl: "", docsUrl: "",
      tags: ["deep learning", "computer vision", "ML systems"],
      nonDeployedException: "",
    },
    {
      slug: "retention-augmented-voice-assistant",
      name: "Retention-Augmented Voice Assistant (research architecture)",
      category: "research-implementation",
      status: "documented",
      visibility: "public",
      featured: true,
      description:
        "A lightweight architecture for stateful voice interaction with an evaluation protocol and a privacy-preserving design, published as a SPECOM 2025 book chapter. The architecture is documented in the publication; no public code repository is claimed here.",
      problem: "Voice assistants that forget context between interactions, and that trade privacy for retention.",
      motivation: "Retention and memory as first-class design concerns for conversational agents.",
      role: "Researcher (first author)",
      contributions: "Architecture design, evaluation protocol and privacy-preserving design, reported in the SPECOM chapter.",
      architecture: "A lightweight retention layer around a voice assistant, evaluated as a complete system rather than as isolated components.",
      technologies: ["Voice interfaces", "Memory / retention", "Evaluation"],
      results: "Published and evaluated in: SPECOM 2025 (Springer Nature Switzerland), DOI 10.1007/978-3-032-07956-5_11.",
      screenshots: [], diagrams: [], githubUrl: "", deploymentUrl: "", docsUrl: "",
      tags: ["memory", "voice assistants", "privacy"],
      nonDeployedException: "",
    },
    {
      slug: "rahmani-portfolio",
      name: "rahmani-portfolio (this site)",
      category: "open-source",
      status: "active",
      visibility: "public",
      featured: true,
      description:
        "This website: a Next.js research-and-engineering portfolio with a server-secured admin, Netlify Blobs persistence, versioned content schemas, structured publications, projects, certificates, lecturing and a Markdown blog.",
      problem: "One place that represents research, engineering, lecturing and credentials with the same rigour — and that can be maintained without a deploy for every edit.",
      motivation: "The portfolio is itself an engineering artefact: typed content models, migrations, secure sessions, backups and tests.",
      role: "Author and maintainer",
      contributions: "Full redesign and implementation: information architecture, editorial design system, content migrations, authentication, admin workspace, SEO, CI and tests.",
      architecture:
        "Next.js 15 (App Router) on Netlify. Content lives in versioned JSON documents in Netlify Blobs; a single administrator signs in server-side (HttpOnly session cookie). Public pages read only published, visible records.",
      technologies: ["Next.js 15", "React 19", "JavaScript", "Netlify Blobs", "Zod"],
      results: "Live at aekrahmani.netlify.app; this repository carries the source, CI workflows and the test suite.",
      screenshots: [], diagrams: [],
      githubUrl: "https://github.com/RAHAMNIabdelkaderseifelislem/portfolio",
      deploymentUrl: "https://aekrahmani.netlify.app",
      docsUrl: "",
      tags: ["Next.js", "open source", "this site"],
      nonDeployedException: "",
    },
  ];
}

if (!Array.isArray(raw.researchProjects) || raw.researchProjects.length === 0) {
  const paperSlug = (titlePart) => slugify(titlePart);
  raw.researchProjects = [
    {
      slug: "self-improving-agents",
      title: "Self-Improving Intelligent Agents",
      summary: "How generative and cognitive architectures let LLM agents improve their own behaviour through experience — and where the mechanisms break down.",
      description:
        "The core thread of the PhD: architectural patterns for self-improving agents (systematic survey, SN Computer Science), the stochastic mechanisms underneath self-improvement (NCMAI'26), and the boundary conditions where improvement stalls or reverses. The questions are mechanistic, not metaphorical: what exactly changes, what is retained, and what is forgotten?",
      status: "active", featured: true, visibility: "public",
      themes: ["self-improvement", "LLM agents", "cognitive architectures", "meta-reflection"],
      relatedPublications: [
        paperSlug("Architectural Patterns for Self-Improving Intelligent Agents: A Systematic Survey of Generative and Cognitive Approaches"),
        paperSlug("Characterizing Stochastic Self-Improvement in Autonomous LLM Agents: Mechanism Isolation and Boundary Condition Analysis"),
      ],
    },
    {
      slug: "retention-and-memory",
      title: "Retention, Memory and Knowledge Persistence",
      summary: "Stateful interaction without amnesia: lightweight retention architectures, evaluated as whole systems with privacy as a design constraint.",
      description:
        "Retention-augmented interaction (SPECOM 2025) treats memory as an architectural component with costs: what to keep, what to forget, and what must never be stored. This connects directly to continual learning and catastrophic forgetting in the wider programme.",
      status: "active", featured: false, visibility: "public",
      themes: ["memory", "retention", "continual learning", "privacy"],
      relatedPublications: [
        paperSlug("Retention-Augmented Voice Assistant: A Lightweight Architecture for Stateful Interaction with Comprehensive Evaluation and Privacy-Preserving Design"),
      ],
    },
    {
      slug: "adaptive-multi-agent-collaboration",
      title: "Adaptive Multi-Agent Collaboration in Non-Stationary Settings",
      summary: "Monitoring-based adaptation (MIND-META) for teams of agents whose environment — and each other — keep changing.",
      description:
        "When the environment is non-stationary, fixed collaboration strategies decay. MIND-META monitors collaboration health and adapts strategy accordingly. Two co-authored Arabic NLP reviews (NCIIT26) run in parallel as part of the local research community's agenda.",
      status: "active", featured: false, visibility: "public",
      themes: ["multi-agent systems", "adaptation", "non-stationarity", "monitoring"],
      relatedPublications: [
        paperSlug("MIND-META: A Monitoring-Based Adaptive Strategy for Non-Stationary Multi-Agent Collaboration"),
        paperSlug("Semantic Annotation of Arabic Text: A Pipeline-Centric Review"),
        paperSlug("Arabic Dialect Identification on Social Media: A Review of Datasets, Models, and Emerging Trends"),
      ],
    },
  ];
}

if (!Array.isArray(raw.articles) || raw.articles.length === 0) {
  raw.articles = [
    {
      slug: "research-meets-engineering",
      title: "Research asks what agents can become; engineering finds out what survives",
      excerpt: "Inside a working week split between a PhD on self-improving agents and production AI systems — and why each side keeps the other honest.",
      category: "engineering-stories",
      status: "published", visibility: "public", featured: true,
      author: "AbdElKader Seif El Islem Rahmani",
      publishedAt: "2026-10-05", updatedAt: "2026-10-05",
      tags: ["research", "engineering", "AI agents", "production ML"],
      relatedProjects: ["systelium-ai-platform"],
      relatedPublications: [
        slugify("Architectural Patterns for Self-Improving Intelligent Agents: A Systematic Survey of Generative and Cognitive Approaches"),
        slugify("Characterizing Stochastic Self-Improvement in Autonomous LLM Agents: Mechanism Isolation and Boundary Condition Analysis"),
      ],
      references: [
        "Architectural Patterns for Self-Improving Intelligent Agents — SN Computer Science. DOI: 10.1007/s42979-026-05333-6",
        "Characterizing Stochastic Self-Improvement in Autonomous LLM Agents — NCMAI'26, Ouargla.",
      ],
      content: [
        "Research asks what intelligent agents can become. Engineering finds out what survives contact with production. I work on both sides of that sentence, and the friction between them is where most of the learning happens.",
        "",
        "## Two different questions",
        "",
        "In the lab, the question is mechanistic: *what changes* when an agent improves, what is retained, what is forgotten, and under which conditions does self-improvement stall or quietly reverse? My survey work on architectural patterns for self-improving agents, and the mechanism analysis presented at NCMAI'26, are attempts to make those questions precise enough to be wrong.",
        "",
        "In production — 70+ releases on a FastAPI and PostgreSQL platform serving a French client — the question is blunter: does it still work at 3 a.m., can it be rolled back, and what did it cost to run? Uptime, latency and release discipline are not bureaucracy; they are an evaluation protocol applied to a whole system.",
        "",
        "## What each side teaches the other",
        "",
        "- **Production teaches evaluation.** A model that scores well once is a demo. A system evaluated continuously, under drift and load, is evidence.",
        "- **Research teaches humility about mechanisms.** \"The agent learned\" is not an explanation. Which component changed, through what signal, at what retention cost?",
        "- **Both teach documentation.** A result you cannot reconstruct — a run, a release, a lecture — does not compound.",
        "",
        "> Research helps me identify and investigate difficult problems. Engineering allows me to turn ideas into working systems. Lecturing challenges me to understand concepts deeply enough to explain them clearly.",
        "",
        "## The loop I actually work in",
        "",
        "Research → architecture → implementation → experiment → deployment → improvement. The loop is unfashionable as a diagram and unavoidable as a practice. The sections of this site follow it: [research](/research), [engineering](/engineering), and the [publications](/publications) that come out of it.",
      ].join("\n"),
    },
    {
      slug: "notes-on-self-improving-agents",
      title: "Notes on self-improving agents: memory, adaptation, evaluation",
      excerpt: "A short map of one research programme: retention, stochastic self-improvement, and monitoring-based adaptation — and how they relate.",
      category: "research-notes",
      status: "published", visibility: "public", featured: false,
      author: "AbdElKader Seif El Islem Rahmani",
      publishedAt: "2026-11-12", updatedAt: "2026-11-12",
      tags: ["self-improvement", "memory", "multi-agent systems", "adaptation"],
      relatedProjects: ["retention-augmented-voice-assistant"],
      relatedPublications: [
        slugify("Architectural Patterns for Self-Improving Intelligent Agents: A Systematic Survey of Generative and Cognitive Approaches"),
        slugify("Retention-Augmented Voice Assistant: A Lightweight Architecture for Stateful Interaction with Comprehensive Evaluation and Privacy-Preserving Design"),
        slugify("MIND-META: A Monitoring-Based Adaptive Strategy for Non-Stationary Multi-Agent Collaboration"),
      ],
      references: [
        "Architectural Patterns for Self-Improving Intelligent Agents — SN Computer Science. DOI: 10.1007/s42979-026-05333-6",
        "Retention-Augmented Voice Assistant — SPECOM 2025, Springer Nature Switzerland. DOI: 10.1007/978-3-032-07956-5_11",
        "MIND-META — NCIIT26, University of Saida.",
      ],
      content: [
        "Three threads, one programme: can an intelligent system become *measurably* better through experience, without silently losing what it knew?",
        "",
        "## Memory is a cost, not a feature",
        "",
        "Retention-augmented design starts from the uncomfortable observation that remembering everything is neither possible nor desirable. The SPECOM 2025 voice-assistant architecture treats retention as an explicit, evaluated component — including what the design refuses to store, on privacy grounds.",
        "",
        "## Self-improvement has boundary conditions",
        "",
        "Isolating the stochastic mechanisms behind self-improvement in LLM agents (NCMAI'26) is a way of asking where the improvement story stops being true: which gains survive a change of context, and which were noise wearing a lab coat? The systematic survey in SN Computer Science maps the architectural patterns the field has proposed, so the boundary questions can be asked against the whole landscape rather than one system.",
        "",
        "## Adaptation needs monitoring",
        "",
        "In multi-agent collaboration under non-stationarity, MIND-META's premise is that strategy should follow monitored health, not habit. Adaptation without monitoring is just drift with better marketing.",
        "",
        "The through-line is evaluation: retention, improvement and adaptation are claims only when something measured them. That is the thread from [the publications](/publications) to the [research programme](/research) behind them.",
      ].join("\n"),
    },
    {
      slug: "shipping-llm-systems-lessons",
      title: "Shipping LLM systems: lessons from 70+ production releases",
      excerpt: "What production agentic and RAG systems on FastAPI, PostgreSQL, Docker and CI/CD actually demand — beyond the demo.",
      category: "engineering-stories",
      status: "published", visibility: "public", featured: false,
      author: "AbdElKader Seif El Islem Rahmani",
      publishedAt: "2026-12-01", updatedAt: "2026-12-01",
      tags: ["LLM systems", "FastAPI", "CI/CD", "production"],
      relatedProjects: ["systelium-ai-platform"],
      relatedPublications: [],
      references: [],
      content: [
        "A working LLM feature and a production LLM system are different species. Somewhere between the prototype and release number seventy, the second one teaches you things the first one never mentions.",
        "",
        "## The unglamorous list",
        "",
        "- **Structured outputs, or it did not happen.** Downstream code cannot consume vibes; schemas, validation and failure modes come first.",
        "- **Async boundaries are architecture.** Document-heavy workflows need queues and backpressure, not longer timeouts.",
        "- **CI/CD is an evaluation harness.** Every release that ships is a hypothesis tested against production; make rolling back boring.",
        "- **Observability before cleverness.** If you cannot see what the model saw, you cannot improve what it does.",
        "",
        "## Context, honestly",
        "",
        "The numbers attached to this work — 70+ production releases and 99.9% platform uptime for the Systelium engagement — describe that platform and period. They are not a promise about every system, and treating them as one would be exactly the kind of unmeasured claim research trains you to refuse.",
        "",
        "The engineering record lives on the [engineering page](/engineering); the research questions it feeds are on the [research page](/research).",
      ].join("\n"),
    },
  ];
}

// Personal / open-source projects from the author's GitHub profile
// (verified against the repositories themselves; added only when missing).
{
  const have = new Set((raw.projects || []).map((x) => x.slug));
  const ghProjects = [
    { slug: "papersift", name: "PaperSift", category: "open-source", githubUrl: "https://github.com/RAHAMNIabdelkaderseifelislem/papersift", deploymentUrl: "", docsUrl: "https://github.com/RAHAMNIabdelkaderseifelislem/papersift#readme", nonDeployedException: "Open-source repository (pre-release CLI); no public deployment — code and usage are on GitHub.", description: "LLM-powered research assistant that discovers, ranks and organizes academic papers (see data/content.json for the full case study)." },
    { slug: "neuroforge", name: "NeuroForge", category: "open-source", githubUrl: "https://github.com/RAHAMNIabdelkaderseifelislem/NeuroForge", deploymentUrl: "", docsUrl: "https://github.com/RAHAMNIabdelkaderseifelislem/NeuroForge#readme", nonDeployedException: "Open-source repository (beta, run locally); no public deployment is recorded — see the repository README.", description: "Drag-and-drop neural-network builder with PyTorch and Streamlit (see data/content.json for the full case study)." },
    { slug: "architectural-patterns-supplementary-materials", name: "Architectural Patterns for Self-Improving Intelligent Agents — Supplementary Materials", category: "research-implementation", githubUrl: "https://github.com/RAHAMNIabdelkaderseifelislem/Architectural_Patterns_for_Self-Improving_Intelligent_Agents", deploymentUrl: "", docsUrl: "https://github.com/RAHAMNIabdelkaderseifelislem/Architectural_Patterns_for_Self-Improving_Intelligent_Agents#readme", nonDeployedException: "", description: "Supplementary research dataset and reimplementations for the SN Computer Science survey (see data/content.json)." },
    { slug: "hacker-news-relevance", name: "Hacker News Relevance API", category: "open-source", githubUrl: "https://github.com/RAHAMNIabdelkaderseifelislem/hacker-news-relevance", deploymentUrl: "https://hacker-news-relevance.vercel.app", docsUrl: "https://github.com/RAHAMNIabdelkaderseifelislem/hacker-news-relevance#readme", nonDeployedException: "", description: "FastAPI + React relevance ranking over Hacker News stories (see data/content.json for the full case study)." },
  ];
  for (const gp of ghProjects) if (!have.has(gp.slug)) raw.projects = [...(raw.projects || []), gp];
}

const migrated = migrateContent(raw);
writeFileSync(path, `${JSON.stringify(migrated, null, 2)}\n`);
console.log(
  `migrated -> schema v${migrated.schemaVersion}: ${migrated.papers.length} publications, ` +
  `${migrated.projects.length} projects, ${migrated.articles.length} articles, ` +
  `${migrated.certificates.length} certificates, ${migrated.researchProjects.length} research projects, ` +
  `${migrated.courses.length} courses, ${migrated.experience.length} experience records`
);
