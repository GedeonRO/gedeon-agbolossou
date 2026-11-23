// Personal details shown across the site. Fill in the TODO values before deploying.
export const site = {
  name: "Gédéon Agbolossou",
  initials: "GA",
  location: "Lomé, Togo",
  // Absolute URL used by the sitemap, canonical links and social previews.
  // Set NEXT_PUBLIC_SITE_URL to the final domain; on Vercel the production
  // domain is used automatically until then.
  url:
    process.env.NEXT_PUBLIC_SITE_URL ??
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : "http://localhost:3000"),
  // The address recruiters and clients write to.
  email: "gedeonbenoit24@gmail.com",
  // Resume PDFs offered for download, one per site language.
  cv: {
    fr: "/cv/gedeon-agbolossou-cv-fr.pdf",
    en: "/cv/gedeon-agbolossou-resume-en.pdf",
  },
  // Shows the "available for new projects" badge in the hero.
  available: true,
  links: {
    github: "https://github.com/GedeonRO",
    linkedin: "https://www.linkedin.com/in/gedeon-benoit-agbolossou-b36489236/",
    x: "https://x.com/gedeonro",
  },
} as const;
