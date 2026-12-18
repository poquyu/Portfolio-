export interface NavItem {
  label: string;
  href: string;
}

export interface ExperienceItem {
  org: string;
  role: string;
  period: string;
  summary: string;
}

export interface EducationItem {
  institution: string;
  degree: string;
  period: string;
  gpa: string;
  note: string;
}

export interface ResearchItem {
  title: string;
  kind: string;
  year: string;
  summary: string;
  metrics: string[];
}

export interface SkillGroup {
  group: string;
  items: string;
}

export const siteConfig = {
  name: 'William Jeremy Gigir',
  shortName: 'William Jeremy Gigir',
  avatar: {
    src: '/images/william-profile.jpg',
    alt: 'Portrait of William Jeremy Gigir',
  },
  description:
    'Informatics graduate from Telkom University working across machine learning, graph representation learning, data analytics, and static web architecture.',
  location: 'Manado, Indonesia',
  languages: 'English, Indonesian',
  about:
    'Informatics graduate from Telkom University working across machine learning, graph representation learning, data analytics, and static web architecture. My work turns unstructured real-world datasets—from OpenStreetMap road networks to multi-year competition archives—into validated ETL pipelines and reproducible software.',
  email: 'wiliamjeremy8912@gmail.com',
  githubUrl: 'https://github.com/poquyu',
  githubHandle: 'github.com/poquyu',
  linkedinUrl: 'https://www.linkedin.com/in/william-jeremy-gigir-08abb42a8/',
  linkedinLabel: 'LinkedIn',
  nav: [
    { label: 'Projects', href: '/#projects' },
    { label: 'About', href: '/#about' },
    { label: 'Contact', href: '/#contact' },
  ] satisfies NavItem[],
  experience: [
    {
      org: 'Universitas Terbuka Bandung',
      role: 'Data Analyst Intern',
      period: '2025-07 – 2025-09',
      summary:
        'Cleaned and standardized 175,867+ student records across five semesters (2022–2024) and built a Looker Studio BI dashboard analyzing payment trends and academic performance.',
    },
  ] satisfies ExperienceItem[],
  education: [
    {
      institution: 'Telkom University',
      degree: 'Bachelor of Informatics, Computer Science',
      period: '2022 – 2026',
      gpa: '3.59 / 4.00',
      note: 'Undergraduate thesis comparing Node2Vec and Graph Attention Networks across 3,555 Bandung road segments.',
    },
  ] satisfies EducationItem[],
  research: [
    {
      title: 'Graph Representation Learning for Road Network Clustering',
      kind: 'Undergraduate thesis',
      year: '2026',
      summary:
        'Compared Node2Vec and Graph Attention Networks (GAT) across 3,555 OpenStreetMap road segments in Bandung via a custom line-graph pipeline in NetworkX, OSMnx, PyTorch, and scikit-learn. Identified the Geographic Trap and showed attribute-integrated GAT reduces geographic proximity bias by up to 39% across 9 parameter configurations.',
      metrics: ['3,555 road segments', '−39% proximity bias', '9 configs tested'],
    },
    {
      title: 'Fruit Image Segmentation Improvement',
      kind: 'Computer vision research',
      year: '2025',
      summary:
        'Co-authored a CNN classification study on the Fruits-360 dataset using Adaptive Thresholding and Morphological closing preprocessing, improving classification accuracy from a 0.90 baseline to 0.95 across Precision, Recall, and F1-score.',
      metrics: ['0.95 accuracy', '0.90 baseline'],
    },
  ] satisfies ResearchItem[],
  skills: [
    {
      group: 'Languages',
      items: 'Python, TypeScript, JavaScript, Java, Go, C++, SQL',
    },
    {
      group: 'ML & data',
      items: 'PyTorch, TensorFlow, NetworkX, scikit-learn, DuckDB, Looker Studio, MySQL',
    },
    {
      group: 'Web & systems',
      items: 'Astro, Node.js, Next.js, Tailwind CSS, Zod, MapLibre GL, Technical SEO',
    },
  ] satisfies SkillGroup[],
} as const;
