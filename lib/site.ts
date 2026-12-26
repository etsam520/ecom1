export const site = {
  name: "FirmExpo Ecom",
  alternateName: "FirmExpo Industrial Marketplace",
  shortName: "FirmExpo Ecom",
  url: process.env.NEXT_PUBLIC_SITE_URL || "https://ecom.firmexpo.com",
  parentName: "FirmExpo",
  parentUrl: "https://firmexpo.com",
  tagline: "Industrial sourcing, quoted by dealers",
  description:
    "FirmExpo Ecom is the B2B sourcing marketplace for heavy materials and industrial equipment. Select the products you need, send one inquiry, and receive quotes from up to 20 dealers who supply them.",
  email: "info@firmexpo.com",
  communityEmail: "community@firmexpo.com",
  locale: "en_US",
  language: "en",
  themeColor: "#ec740a",
  backgroundColor: "#fffdf9",
} as const;

export const MAX_INQUIRY_DEALERS = Math.max(
  1,
  Math.min(20, Number(process.env.MAX_INQUIRY_DEALERS || 20) || 20),
);
