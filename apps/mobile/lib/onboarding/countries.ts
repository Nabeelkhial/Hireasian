/** Country registry from design/screens/1-candidate/Onboarding.dc.html — Asia first, world on demand. */

export type CountryRegion = { name: string; list: string[] };

export const ASIA_REGIONS: CountryRegion[] = [
  {
    name: "East Asia",
    list: [
      "China",
      "Hong Kong",
      "Japan",
      "Macau",
      "Mongolia",
      "North Korea",
      "South Korea",
      "Taiwan",
    ],
  },
  {
    name: "Southeast Asia",
    list: [
      "Brunei",
      "Cambodia",
      "Indonesia",
      "Laos",
      "Malaysia",
      "Myanmar",
      "Philippines",
      "Singapore",
      "Thailand",
      "Timor-Leste",
      "Vietnam",
    ],
  },
  {
    name: "South Asia",
    list: [
      "Afghanistan",
      "Bangladesh",
      "Bhutan",
      "India",
      "Maldives",
      "Nepal",
      "Pakistan",
      "Sri Lanka",
    ],
  },
  {
    name: "Central Asia",
    list: [
      "Kazakhstan",
      "Kyrgyzstan",
      "Tajikistan",
      "Turkmenistan",
      "Uzbekistan",
    ],
  },
  {
    name: "West Asia and the Gulf",
    list: [
      "Armenia",
      "Azerbaijan",
      "Bahrain",
      "Cyprus",
      "Georgia",
      "Iran",
      "Iraq",
      "Israel",
      "Jordan",
      "Kuwait",
      "Lebanon",
      "Oman",
      "Palestine",
      "Qatar",
      "Saudi Arabia",
      "Syria",
      "Türkiye",
      "United Arab Emirates",
      "Yemen",
    ],
  },
];

export const WORLD_REGIONS: CountryRegion[] = [
  {
    name: "Oceania",
    list: [
      "Australia",
      "Fiji",
      "Kiribati",
      "Marshall Islands",
      "Micronesia",
      "Nauru",
      "New Zealand",
      "Palau",
      "Papua New Guinea",
      "Samoa",
      "Solomon Islands",
      "Tonga",
      "Tuvalu",
      "Vanuatu",
    ],
  },
  {
    name: "Europe",
    list: [
      "Albania",
      "Andorra",
      "Austria",
      "Belarus",
      "Belgium",
      "Bosnia and Herzegovina",
      "Bulgaria",
      "Croatia",
      "Czechia",
      "Denmark",
      "Estonia",
      "Finland",
      "France",
      "Germany",
      "Greece",
      "Hungary",
      "Iceland",
      "Ireland",
      "Italy",
      "Kosovo",
      "Latvia",
      "Liechtenstein",
      "Lithuania",
      "Luxembourg",
      "Malta",
      "Moldova",
      "Monaco",
      "Montenegro",
      "Netherlands",
      "North Macedonia",
      "Norway",
      "Poland",
      "Portugal",
      "Romania",
      "Russia",
      "San Marino",
      "Serbia",
      "Slovakia",
      "Slovenia",
      "Spain",
      "Sweden",
      "Switzerland",
      "Ukraine",
      "United Kingdom",
      "Vatican City",
    ],
  },
  {
    name: "Americas",
    list: [
      "Antigua and Barbuda",
      "Argentina",
      "Bahamas",
      "Barbados",
      "Belize",
      "Bolivia",
      "Brazil",
      "Canada",
      "Chile",
      "Colombia",
      "Costa Rica",
      "Cuba",
      "Dominica",
      "Dominican Republic",
      "Ecuador",
      "El Salvador",
      "Grenada",
      "Guatemala",
      "Guyana",
      "Haiti",
      "Honduras",
      "Jamaica",
      "Mexico",
      "Nicaragua",
      "Panama",
      "Paraguay",
      "Peru",
      "Saint Kitts and Nevis",
      "Saint Lucia",
      "Saint Vincent and the Grenadines",
      "Suriname",
      "Trinidad and Tobago",
      "United States",
      "Uruguay",
      "Venezuela",
    ],
  },
  {
    name: "Africa",
    list: [
      "Algeria",
      "Angola",
      "Benin",
      "Botswana",
      "Burkina Faso",
      "Burundi",
      "Cabo Verde",
      "Cameroon",
      "Central African Republic",
      "Chad",
      "Comoros",
      "Congo",
      "Côte d'Ivoire",
      "DR Congo",
      "Djibouti",
      "Egypt",
      "Equatorial Guinea",
      "Eritrea",
      "Eswatini",
      "Ethiopia",
      "Gabon",
      "Gambia",
      "Ghana",
      "Guinea",
      "Guinea-Bissau",
      "Kenya",
      "Lesotho",
      "Liberia",
      "Libya",
      "Madagascar",
      "Malawi",
      "Mali",
      "Mauritania",
      "Mauritius",
      "Morocco",
      "Mozambique",
      "Namibia",
      "Niger",
      "Nigeria",
      "Rwanda",
      "São Tomé and Príncipe",
      "Senegal",
      "Seychelles",
      "Sierra Leone",
      "Somalia",
      "South Africa",
      "South Sudan",
      "Sudan",
      "Tanzania",
      "Togo",
      "Tunisia",
      "Uganda",
      "Zambia",
      "Zimbabwe",
    ],
  },
];

export const POPULAR_OUTSIDE_ASIA = [
  "Australia",
  "New Zealand",
  "United Kingdom",
  "United States",
  "Canada",
  "Germany",
  "Netherlands",
  "Ireland",
] as const;

export const REMOTE_ANYWHERE = "Anywhere (remote)";

/** Flat list for legacy chip UIs / quick picks (Asia + popular diaspora). */
export const COUNTRY_OPTIONS = [
  ...ASIA_REGIONS.flatMap((r) => r.list),
  ...POPULAR_OUTSIDE_ASIA,
] as const;

export const ALL_COUNTRIES: string[] = [
  ...new Set([
    ...ASIA_REGIONS.flatMap((r) => r.list),
    ...WORLD_REGIONS.flatMap((r) => r.list),
  ]),
].sort((a, b) => a.localeCompare(b));

export function searchCountries(
  query: string,
  opts?: { includeWorld?: boolean },
): CountryRegion[] {
  const term = query.trim().toLowerCase();
  const includeWorld = opts?.includeWorld ?? true;
  const source = includeWorld
    ? [...ASIA_REGIONS, ...WORLD_REGIONS]
    : ASIA_REGIONS;

  if (!term) {
    if (includeWorld) {
      return [
        ...ASIA_REGIONS,
        { name: "Popular outside Asia", list: [...POPULAR_OUTSIDE_ASIA] },
        ...WORLD_REGIONS,
      ];
    }
    return ASIA_REGIONS;
  }

  const hits = ALL_COUNTRIES.filter((c) => c.toLowerCase().includes(term));
  if (!hits.length) return [];
  return [{ name: `${hits.length} matches`, list: hits }];
}

export const LANGUAGES = [
  "English",
  "中文",
  "日本語",
  "한국어",
  "Bahasa Indonesia",
  "Bahasa Melayu",
  "Tiếng Việt",
  "ไทย",
  "Filipino",
  "हिन्दी",
  "اردو",
  "العربية",
] as const;

export const PRODUCT_VALUE_PROPS = [
  {
    title: "Swipe jobs that fit",
    body: "One role at a time, globally. Every match shows why — skills, experience, logistics — never a “chance of getting hired.”",
  },
  {
    title: "You approve every application",
    body: "AI can draft materials, but OpenJobClaw never marks Applied until you confirm or a confirmation email arrives.",
  },
  {
    title: "Your answers stay yours",
    body: "Right-to-work and private status are never guessed. You choose what employers see.",
  },
] as const;
