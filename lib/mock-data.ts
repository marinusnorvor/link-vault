export type LinkType = "Opportunity" | "Article" | "Book" | "Paper" | "Tool" | "Other"
export type OpportunityStatus = "Saved" | "Preparing" | "Applied" | "Interview" | "Offer" | "Rejected"

export type Citation = {
  authors: string
  publicationDate: string
  publisher: string
  doi: string
}

export type SavedLink = {
  id: string
  url: string
  title: string
  site: string
  description: string
  image: string
  type: LinkType
  tags: string[]
  note: string
  favorite: boolean
  savedAt: string
  reminder?: string
  citation?: Citation
  opportunityId?: string
}

export type Opportunity = {
  id: string
  linkId: string
  title: string
  organization: string
  status: OpportunityStatus
  deadline: string
  appliedAt?: string
  notes: string
  requirements: { id: string; text: string; done: boolean }[]
  archived?: boolean
  updatedAt?: string
}

export type SharedRequest = {
  id: string
  title: string
  site: string
  description: string
  image: string
  sender: string
  initials: string
  color: string
  message: string
  sentAt: string
  status: "Pending" | "Accepted" | "Declined"
  direction: "inbound" | "outbound"
}

export type ProfileAnswer = { id: string; label: string; category: string; text: string }
export type Invite = { id: string; url: string; status: "Unused" | "Used" | "Expired"; created: string }

const photo = (id: string, width = 900) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${width}&q=82`

export const initialLinks: SavedLink[] = [
  {
    id: "link-1", url: "https://www.nsfgrfp.org/", title: "NSF Graduate Research Fellowship Program", site: "nsfgrfp.org",
    description: "A prestigious fellowship supporting outstanding graduate students in science, technology, engineering, and mathematics.",
    image: photo("photo-1523580494863-6f3031224c94"), type: "Opportunity", tags: ["fellowship", "research", "graduate school"], note: "Ask Priya to review my personal statement.", favorite: true, savedAt: "2026-11-17", reminder: "2026-11-20T09:00",
  },
  {
    id: "link-2", url: "https://www.nature.com/articles/s41586-024-07487-w", title: "The future of scientific discovery with AI", site: "nature.com",
    description: "How machine learning is changing the way researchers form hypotheses and explore complex systems.",
    image: photo("photo-1532094349884-543bc11b234d"), type: "Paper", tags: ["AI", "research methods"], note: "Useful framing for the literature review.", favorite: true, savedAt: "2026-11-15",
    citation: { authors: "Wang, Y., & Chen, L.", publicationDate: "2024", publisher: "Nature", doi: "10.1038/s41586-024-07487-w" },
  },
  {
    id: "link-3", url: "https://www.goodreads.com/book/show/23692271-the-design-of-everyday-things", title: "The Design of Everyday Things", site: "goodreads.com",
    description: "A classic exploration of how thoughtful design makes everyday objects intuitive and delightful to use.",
    image: photo("photo-1544947950-fa07a98d237f"), type: "Book", tags: ["design", "reading list"], note: "Read chapters 3–5 before the studio critique.", favorite: false, savedAt: "2026-11-14",
    citation: { authors: "Norman, D. A.", publicationDate: "2013", publisher: "Basic Books", doi: "" },
  },
  {
    id: "link-4", url: "https://www.nature.com/articles/d41586-024-00620-1", title: "Why biodiversity matters more than ever", site: "nature.com",
    description: "A clear overview of the connections between healthy ecosystems, climate resilience, and human wellbeing.",
    image: photo("photo-1470770841072-f978cf4d019e"), type: "Article", tags: ["climate", "reading list"], note: "Share with the lab reading group.", favorite: false, savedAt: "2026-11-13",
    citation: { authors: "Tollefson, J.", publicationDate: "2024", publisher: "Nature", doi: "10.1038/d41586-024-00620-1" },
  },
  {
    id: "link-5", url: "https://www.notion.so/product", title: "Notion — one workspace, every team", site: "notion.so",
    description: "A flexible workspace for capturing notes, organizing projects, and keeping a team's knowledge in one place.",
    image: photo("photo-1497366754035-f200968a6e72"), type: "Tool", tags: ["productivity", "writing"], note: "Try the research database template.", favorite: true, savedAt: "2026-11-12",
  },
  {
    id: "link-6", url: "https://www.fulbright.org/", title: "Fulbright U.S. Student Program", site: "fulbright.org",
    description: "Opportunities for recent graduates to study, teach, or conduct research abroad through cultural exchange.",
    image: photo("photo-1521737711867-e3b97375f902"), type: "Opportunity", tags: ["fellowship", "international"], note: "Need two faculty recommendations.", favorite: true, savedAt: "2026-11-11", reminder: "2026-11-26T14:30",
  },
  {
    id: "link-7", url: "https://arxiv.org/abs/2401.01391", title: "Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks", site: "arxiv.org",
    description: "A foundational paper combining parametric and non-parametric memory for more knowledge-rich language generation.",
    image: photo("photo-1451187580459-43490279c0fa"), type: "Paper", tags: ["AI", "NLP", "research methods"], note: "Revisit the ablation results.", favorite: false, savedAt: "2026-11-10",
    citation: { authors: "Lewis, P., et al.", publicationDate: "2020", publisher: "NeurIPS", doi: "10.48550/arXiv.2005.11401" },
  },
  {
    id: "link-8", url: "https://www.theatlantic.com/technology/archive/2024/02/attention-economy/677519/", title: "The internet is making us worse at reading", site: "theatlantic.com",
    description: "A thoughtful look at how digital reading habits are shifting and what that means for deep attention.",
    image: photo("photo-1500530855697-b586d89ba3ee"), type: "Article", tags: ["attention", "writing"], note: "Good opening quote for the seminar.", favorite: false, savedAt: "2026-11-08",
    citation: { authors: "Wu, T.", publicationDate: "2024", publisher: "The Atlantic", doi: "" },
  },
  {
    id: "link-9", url: "https://www.figma.com/", title: "Figma — collaborative interface design", site: "figma.com",
    description: "A collaborative design platform for creating, prototyping, and sharing digital products with a team.",
    image: photo("photo-1460925895917-afdab827c52f"), type: "Tool", tags: ["design", "productivity"], note: "Explore variables for the component library.", favorite: false, savedAt: "2026-11-06",
  },
  {
    id: "link-10", url: "https://www.gatescambridge.org/", title: "Gates Cambridge Scholarship", site: "gatescambridge.org",
    description: "A fully funded scholarship for exceptional applicants pursuing postgraduate study at the University of Cambridge.",
    image: photo("photo-1523050854058-8df90110c9f1"), type: "Opportunity", tags: ["scholarship", "graduate school"], note: "Check department nomination timeline.", favorite: false, savedAt: "2026-11-03", reminder: "2026-11-22T10:00",
  },
  {
    id: "link-11", url: "https://www.zotero.org/", title: "Zotero — your personal research assistant", site: "zotero.org",
    description: "Collect, organize, cite, and share research from your browser with a free, open-source reference manager.",
    image: photo("photo-1516321318423-f06f85e504b3"), type: "Tool", tags: ["research methods", "productivity"], note: "Import the old citations folder.", favorite: false, savedAt: "2026-10-29",
  },
  {
    id: "link-12", url: "https://www.pnas.org/doi/10.1073/pnas.2312345121", title: "Designing for trust in human-AI collaboration", site: "pnas.org",
    description: "New research on the cues and interaction patterns that help people calibrate trust in AI-assisted decisions.",
    image: photo("photo-1519389950473-47ba0277781c"), type: "Paper", tags: ["AI", "design"], note: "Compare the trust calibration scale with our pilot.", favorite: true, savedAt: "2026-10-25",
    citation: { authors: "Shin, D., & Park, Y.", publicationDate: "2023", publisher: "PNAS", doi: "10.1073/pnas.2312345121" },
  },
  { id: "link-13", url: "https://www.rhodeshouse.ox.ac.uk/scholarships", title: "Rhodes Scholarship", site: "rhodeshouse.ox.ac.uk", description: "A fully funded postgraduate award for students with academic distinction and a commitment to service.", image: "", type: "Opportunity", tags: ["scholarship", "graduate school"], note: "", favorite: false, savedAt: "2026-11-18" },
  { id: "link-14", url: "https://www.hertzfoundation.org/the-fellowship/", title: "Hertz Fellowship", site: "hertzfoundation.org", description: "A graduate fellowship for scientists and engineers pursuing research with broad impact.", image: "", type: "Opportunity", tags: ["fellowship", "research"], note: "", favorite: false, savedAt: "2026-11-18" },
]

export const initialOpportunities: Opportunity[] = [
  { id: "opp-saved-1", linkId: "link-1", title: "NSF Graduate Research Fellowship", organization: "National Science Foundation", status: "Saved", deadline: "2026-12-05", notes: "", requirements: [], updatedAt: "2026-11-18" },
  { id: "opp-saved-2", linkId: "link-6", title: "Fulbright U.S. Student Program", organization: "Institute of International Education", status: "Saved", deadline: "2027-01-12", notes: "", requirements: [], updatedAt: "2026-11-17" },
  { id: "opp-saved-3", linkId: "link-10", title: "Gates Cambridge Scholarship", organization: "University of Cambridge", status: "Saved", deadline: "2026-12-03", notes: "", requirements: [], updatedAt: "2026-11-16" },
  { id: "opp-saved-4", linkId: "link-13", title: "Rhodes Scholarship", organization: "Rhodes Trust", status: "Saved", deadline: "2026-12-01", notes: "", requirements: [], updatedAt: "2026-11-18" },
  { id: "opp-saved-5", linkId: "link-14", title: "Hertz Fellowship", organization: "Hertz Foundation", status: "Saved", deadline: "2027-01-05", notes: "", requirements: [], updatedAt: "2026-11-18" },
  { id: "app-1", linkId: "link-2", title: "NSF Graduate Research Fellowship", organization: "National Science Foundation", status: "Preparing", deadline: "2026-11-21", notes: "Focus the statement on community-led research and open science.", requirements: [{ id: "r1", text: "Personal statement", done: true }, { id: "r2", text: "Graduate research plan", done: true }, { id: "r3", text: "Transcripts", done: false }, { id: "r4", text: "Three recommendation letters", done: false }, { id: "r5", text: "Submit application", done: false }], updatedAt: "2026-11-18" },
  { id: "app-2", linkId: "link-4", title: "Fulbright U.S. Student Program", organization: "Institute of International Education", status: "Applied", deadline: "2026-11-27", appliedAt: "2026-11-10", notes: "Application submitted. Follow up with the campus office.", requirements: [{ id: "r6", text: "Project proposal", done: true }, { id: "r7", text: "Personal statement", done: true }, { id: "r8", text: "Language evaluation", done: true }, { id: "r9", text: "Campus interview", done: true }], updatedAt: "2026-11-15" },
  { id: "app-3", linkId: "link-7", title: "Gates Cambridge Scholarship", organization: "University of Cambridge", status: "Interview", deadline: "2026-11-10", appliedAt: "2026-11-08", notes: "Prepare for the panel conversation.", requirements: [{ id: "r10", text: "Application submitted", done: true }, { id: "r11", text: "References received", done: true }, { id: "r12", text: "Interview preparation", done: false }], updatedAt: "2026-11-17" },
  { id: "app-4", linkId: "link-8", title: "Human-centered AI research assistant", organization: "Stanford HAI", status: "Offer", deadline: "2026-12-04", appliedAt: "2026-10-28", notes: "Compare the offer with current commitments.", requirements: [{ id: "r13", text: "Resume and cover letter", done: true }, { id: "r14", text: "First interview", done: true }, { id: "r15", text: "Review offer", done: false }], updatedAt: "2026-11-16" },
  { id: "app-5", linkId: "link-11", title: "Climate communications fellowship", organization: "The Nature Conservancy", status: "Rejected", deadline: "2026-11-12", appliedAt: "2026-10-18", notes: "Keep the writing sample for future applications.", requirements: [{ id: "r16", text: "Application submitted", done: true }, { id: "r17", text: "Panel interview", done: true }], updatedAt: "2026-11-12" },
  { id: "app-6", linkId: "link-12", title: "Responsible AI Research Grant", organization: "Partnership on AI", status: "Preparing", deadline: "2026-12-08", notes: "Draft a concise project summary.", requirements: [{ id: "r18", text: "Project summary", done: true }, { id: "r19", text: "Budget draft", done: false }, { id: "r20", text: "Submit application", done: false }], updatedAt: "2026-11-18" },
]

export const initialSharedRequests: SharedRequest[] = [
  { id: "share-1", title: "Funding opportunities for first-gen researchers", site: "insidehighered.com", description: "A curated roundup of funding programs and mentorship for first-generation graduate students.", image: photo("photo-1523240795612-9a054b0db644", 800), sender: "Maya Patel", initials: "MP", color: "bg-amber-100 text-amber-800", message: "Thought this might be a good fit for your fellowship list!", sentAt: "2 hours ago", status: "Pending", direction: "inbound" },
  { id: "share-2", title: "Open-source tools for systematic reviews", site: "osf.io", description: "A practical guide to transparent and reproducible workflows for evidence synthesis.", image: photo("photo-1454165804606-c3d57bc86b40", 800), sender: "Theo Martin", initials: "TM", color: "bg-sky-100 text-sky-800", message: "Useful for the methods workshop next month.", sentAt: "Yesterday", status: "Pending", direction: "inbound" },
  { id: "share-3", title: "A guide to accessible data visualization", site: "data-to-viz.com", description: "A decision tree for choosing clear, inclusive chart forms for different kinds of data.", image: photo("photo-1551288049-bebda4e38f71", 800), sender: "You", initials: "JL", color: "bg-violet-100 text-violet-800", message: "For the lab's visualization resources.", sentAt: "Oct 30", status: "Accepted", direction: "outbound" },
]

export const initialAnswers: ProfileAnswer[] = [
  { id: "ans-1", label: "Short professional bio", category: "Bio", text: "Jordan Lee is a doctoral researcher studying how people build trust with AI-assisted tools. Their work combines human-computer interaction, qualitative methods, and a commitment to making research more accessible." },
  { id: "ans-2", label: "Why this research matters", category: "Essay answers", text: "I want to help build technologies that make people feel more capable, not less. My research asks how transparent, well-designed AI systems can support human judgment while keeping people in control." },
  { id: "ans-3", label: "Research interests", category: "Education", text: "Human-computer interaction, responsible AI, accessibility, research methods, and the design of collaborative tools for knowledge work." },
  { id: "ans-4", label: "Leadership experience", category: "Essay answers", text: "As co-lead of our graduate peer writing group, I created a supportive weekly space where researchers share early drafts, set goals, and give thoughtful feedback." },
]

export const initialInvites: Invite[] = [
  { id: "invite-1", url: "linkvault.app/invite/jordan-w6p2", status: "Unused", created: "Nov 16, 2026" },
  { id: "invite-2", url: "linkvault.app/invite/jordan-k3m9", status: "Used", created: "Nov 02, 2026" },
  { id: "invite-3", url: "linkvault.app/invite/jordan-a1r4", status: "Expired", created: "Oct 12, 2026" },
]
