// ALL website copy lives here. Edit text here, not inside the components.
// Anything marked PLACEHOLDER is invented: replace it with real data before launch.
import {
  FiCamera, FiFileText, FiTrendingUp, FiTarget, FiAward, FiMonitor, FiSlash,
  FiActivity, FiCpu, FiTool, FiEdit3, FiHash, FiLayers, FiTag,
} from "react-icons/fi";
import { FiCalendar, FiBookOpen, FiGift } from "react-icons/fi";
import { FiUsers, FiGlobe, FiCheckCircle } from "react-icons/fi";

// PLACEHOLDER numbers: replace with real, approved figures
export const stats = [
  { icon: FiUsers, end: 500, suffix: "+", label: "Learners" },
  { icon: FiCalendar, end: 40, suffix: "+", label: "Workshops" },
  { icon: FiBookOpen, end: 25, suffix: "+", label: "Courses" },
  { icon: FiAward, end: 15, suffix: "+", label: "Instructors" },
  { icon: FiGlobe, end: 10, suffix: "+", label: "Partner institutions" },
  { icon: FiCheckCircle, end: 300, suffix: "+", label: "Certificates issued" },
];
export const hero = {
  pill: "AI research · training · collaboration",
  titleStart: "Mapping the",
  titleSoft: "living",
  titleMid: "geography of",
  titleGradient: "machine intelligence.",
text: "We teach and research across five connected programs: web, games, AI agents, AI and cyber security. Together they make one working lab.",};
// PLACEHOLDER data: replace with real figures
// PLACEHOLDER data: replace with real figures
export const impact = {
  eyebrow: "Our impact",
  title: "Learning, turned into",
  gradient: "real progress",
  sub: "A snapshot of how the programme is growing across training, workshops and learners.",
  chart: {
    title: "Learning momentum",
    sub: "Learners and active courses, 2021 to 2025",
    labels: ["2021", "2022", "2023", "2024", "2025"],
    series: [
      { name: "Learners", color: "#5aa2fa", points: [40, 65, 110, 160, 220] },        // orange
      { name: "Active courses", color: "#22d3ee", points: [15, 28, 42, 58, 78] },     // cyan
    ],
  },
  donut: {
    title: "Programme focus",
    sub: "How activity is split across the programme",
    centerValue: "80+",
    centerLabel: "Active courses",
    segments: [
      { name: "Training", pct: 55, color: "#5aa2fa" },       // orange
      { name: "Workshops", pct: 20, color: "#0147a3" },      // pink-red
      { name: "Collaboration", pct: 15, color: "#38bdf8" },  // violet
      { name: "Resources", pct: 10, color: "#22d3ee" },      // cyan
    ],
  },
};
export const brand = {
  name: "Synapse Labs", // Shown in navbar, footer, and login
  tagline: "AI study help that explains, not just answers.", // PLACEHOLDER
};

export const navLinks = [
  { label: "Director", id: "director" },
  { label: "Impact", id: "impact" },
  { label: "Subjects", id: "subjects" },
  { label: "Programs", id: "programs" },
  { label: "About", id: "about" },
  { label: "Contact", id: "contact" },
];


// PLACEHOLDER: replace the text and perks with your real details
export const programs = {
  title: "Workshops, training",
  gradient: "and benefits",
  sub: "Join a live workshop, start free training, and enjoy what comes with the platform.",
  items: [
    {
      name: "Workshops",
      icon: FiCalendar,
      tag: "Live sessions",
      text: "Hands-on sessions where you practise with an instructor.",
      perks: ["Instructor-led live sessions", "Small groups, so you can ask questions", "Practice exercises with feedback"],
      cta: "Join a workshop",
      to: "/login",
    },
    {
      name: "Training",
      icon: FiBookOpen,
      free: true,        // shows the big "Free" label and the highlighted style
      featured: true,
      text: "Guided learning paths that build your skills step by step.",
      perks: ["Free for every student", "Step-by-step guided lessons", "Learn at your own pace", "Track your progress as you go"],
      cta: "Start free training",
      to: "/login",
    },
    {
      name: "Benefits",
      icon: FiGift,
      tag: "Included",
      text: "What you get as part of the platform.",
      perks: ["Ad-free, distraction-free learning", "Past papers archive", "Progress tracking and daily goals", "Leaderboard and streaks"],
      cta: "See all features",
      to: "#features",
    },
  ],
};
export const pills = [
  "Photo questions", "Step-by-step solutions", "Past papers", "Daily goals",
  "Leaderboard", "Progress tracking", "Distraction-free", "Ad-free", "Grades 9-12",
];

export const features = {
  title: "Built for how you",
  gradient: "actually learn",
  sub: "Everything a Grade 9-12 student needs, in one calm place.",
  items: [
    { icon: FiCamera, title: "Ask by text or photo", text: "Type your question or snap a picture of it. You get a clear explanation broken into small steps, so you see why each step works.", big: true },
    { icon: FiFileText, title: "Past papers archive", text: "Practise with past papers, organised by subject and year." },
    { icon: FiTrendingUp, title: "Progress tracking", text: "See which topics are strong and which need another look." },
    { icon: FiTarget, title: "Daily goals", text: "Set a small target each day and build a study habit." },
    { icon: FiAward, title: "Leaderboard", text: "Friendly competition to keep you motivated." },
  ],
};

import {
  FiEye, FiBarChart2, FiMessageCircle, FiSun, FiHeart, FiShield,
} from "react-icons/fi";

export const subjects = {
  sub: "Explore the teams working across AI, health, agriculture, security, games, and software.",
  items: [
    {
      name: "Computer Vision & Machine Learning Lab",
      text: "Teaches machines to interpret images and video with precision, powering inspection, surveillance, and recognition systems that perform reliably at scale.",
      icon: FiEye,
      lead: "Bisma Saleem",
    },
    {
      name: "Data Science Lab",
      text: "Transforms large, complex datasets into clear evidence and forecasts that help institutions, industry, and government make confident decisions.",
      icon: FiBarChart2,
      lead: "Muhammad Kamran",
    },
    {
      name: "Generative AI Lab",
      text: "Builds responsible generative-AI capabilities for knowledge work, language technologies, and human-centred intelligent assistants.",
      icon: FiMessageCircle,
      lead: "Tooba Pervaiz",
    },
    {
      name: "AgriTech Lab",
      text: "Combines AI, satellite imagery, and field sensing to help farmers monitor crops, anticipate yields, and use resources more sustainably.",
      icon: FiSun,
      lead: "Muhammad Abdullah Javaid",
    },
    {
      name: "AI for Health Lab",
      text: "Partners with clinicians to build trustworthy AI for earlier diagnosis, medical imaging, and more accessible patient care.",
      icon: FiHeart,
      lead: "Sadaf",
    },
    {
      name: "Robotics & IoT Lab",
      text: "Designs connected intelligent systems that perceive their environment, make informed decisions, and operate reliably in real-world settings.",
      icon: FiCpu,
    },
    {
      name: "Bioinformatics Lab",
      text: "Applies data science and machine learning to biological data, supporting discovery, analysis, and evidence-led healthcare research.",
      icon: FiActivity,
    },
    {
      name: "Game Studio Lab",
      text: "Designs intelligent games, simulations, and extended-reality experiences that engage players and make learning and training more effective.",
      icon: FiLayers,
      lead: "Taiba Sanaullah",
    },
    {
      name: "Cyber Intelligence Lab",
      text: "Develops AI-driven defences that anticipate, detect, and contain cyber threats, protecting critical digital infrastructure and sensitive data.",
      icon: FiShield,
    },
    {
      name: "Full Stack Development Lab",
      text: "Builds modern web applications end to end, from interface design and APIs to databases, cloud deployment, and scaling real products.",
      icon: FiMonitor,
    },
  ],
};

export const how = {
  title: "Get started in",
  gradient: "3 easy steps",
  sub: "From sign up to your first explanation in a few minutes.",
  steps: [
    { title: "Create your account", text: "Sign up and pick your grade and subjects." },
    { title: "Ask naturally", text: "Type a question or upload a photo of it. Get a step-by-step explanation." },
    { title: "Track your growth", text: "Daily goals and progress charts show what to practise next." },
  ],
  // PLACEHOLDER: all dashboard numbers and names below are sample data
  dashboard: {
    bars: [
      { name: "CyberSecurity", v: 88, color: "#3B82F6" },
      { name: "AI", v: 72, color: "#22d3ee" },                  // cyan
      { name: "Gaming", v: 65, color: "#a78bfa" },              // violet
      { name: "Web Development", v: 54, color: "#ff4d6d" },     // pink-red
      { name: "Data Science", v: 79, color: "#fbbf24" },        // amber
    ],
    goal: { done: 4, total: 5 },
    board: [{ n: "Instructor A", s: 940 }, { n: "Instructor B", s: 905 }, { n: "Instructor C", s: 870 }],
    activity: ["Finished a trigonometry quiz", "Asked a physics question", "Reached a 5-day streak"],
  },
};
// PLACEHOLDER: these are NOT real students. Replace with real, permitted quotes or remove the section.
export const testimonials = [
  { name: "Student Name", role: "Grade 10", text: "Sample feedback goes here. Describe what changed for you after using the platform." },
  { name: "Student Name", role: "Grade 11", text: "Sample feedback goes here. Mention a subject or feature you found most useful." },
  { name: "Parent Name", role: "Parent", text: "Sample feedback goes here. Share what you noticed about your child's study habits." },
];

// PLACEHOLDER: every price below is invented
export const pricing = {
  title: "Simple",
  gradient: "pricing",
  sub: "Start free. Upgrade only if you want more.",
  tiers: [
    { name: "Free", monthly: 0, yearly: 0, text: "Try the basics.", perks: ["Limited daily questions", "Basic progress tracking", "Ad-free"] },
    { name: "Plus", monthly: 1000, yearly: 800, text: "For regular study.", perks: ["More daily questions", "Past papers archive", "Full progress tracking", "Daily goals & leaderboard"], featured: true },
    { name: "Family", monthly: 2000, yearly: 1600, text: "For siblings sharing one plan.", perks: ["Everything in Plus", "Multiple student profiles", "Priority support"] },
  ],
};

// PLACEHOLDER: replace with the real name, title and message
// PLACEHOLDER: replace with the real name, title and message
export const director = {
  name: "Dr. Usman Ghani",
  role: "Director, NCAI",
  eyebrow: "Director's message",
  lead: "Welcome message from",
  bold: "the Director",
  subheading: "A note to every student",
  paragraphs: [
    "Write the director's welcome message here: a warm opening and what the programme stands for.",
    "A second short paragraph about the vision, and an invitation to join the workshops and free training.",
  ],
  points: [
    "Free training for every student",
    "Live, instructor-led workshops",
    "Ad-free, distraction-free learning",
  ],
  cta: "Start free training",
   quote: "Add the director's own words here: one or two sentences about the vision.",
  tagLabel: "Your centre name",     // small label on the photo
  tagText: "Leadership & vision",  
};
export const about = {
  title: "Our",
  gradient: "mission",
  text: [
    "We believe every student can learn anything once it is explained clearly. Too many learners memorise steps without knowing why they work.",
    "Our aim is simple: explanations that make sense, practice that fits your level, and a calm place to study without ads or noise.",
  ],
  // these are facts about the product design, not invented stats
  counters: [
    { to: 5, label: "Subject areas" },
    { to: 1000, label: "+ Students)" },
  ],
};

export const faq = {
  title: "Questions,",
  gradient: "answered",
  items: [
    { q: "Who is this for?", a: "Students in Grades 9 to 12 studying Science, Technology, Engineering, Arts and Maths." },
    { q: "How do I ask a question?", a: "Type it in, or take a photo of the question and upload it. You get an explanation broken into steps." },
    { q: "Does it only give final answers?", a: "No. The focus is on the steps and the reasoning, so you understand the concept instead of copying a result." },
    { q: "Are there ads?", a: "No. The interface is kept simple and distraction-free." },
    { q: "Can I try it before paying?", a: "Yes, there is a free plan. See the pricing section for what each plan includes." }, // PLACEHOLDER: confirm plan details
  ],
};

export const contact = {
  title: "Get in",
  gradient: "touch",
  sub: "Questions, feedback or partnership ideas? Send us a message.",
  // PLACEHOLDER: use your real contact details
  info: [
    { label: "Email", value: "hello@yourdomain.com" },
    { label: "Location", value: "Your city, Pakistan" },
    { label: "Hours", value: "Mon to Fri, 9am to 6pm" },
  ],
};

export const cta = {
  title: "Ready to actually understand it?",
  text: "Join free and ask your first question today.",
};

export const footerLinks = [
  { head: "Product", links: ["Features", "Subjects", "Pricing"] },
  { head: "Company", links: ["About", "Contact", "FAQ"] },
];

