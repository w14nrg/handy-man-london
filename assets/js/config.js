window.HML_SITE_BASE = location.hostname.endsWith("github.io")
  ? "/" + location.pathname.split("/").filter(Boolean)[0]
  : "";

window.HML_CONFIG = {
  businessName: "Handy-Man London",
  domain: "handy-man.london",
  phone: "",
  whatsapp: "",
  email: "",

  bookingApi: "/api/bookings",
  availabilityApi: "/api/availability",

  aiApi:
    "https://handy-man-london.nicholas-griffith-uk.workers.dev/ai-survey",

  firstHour: 95,
  additionalHalfHour: 35,
  halfDay: 275,
  fullDay: 495,
  materialHandlingPercent: 12,
  vatRegistered: false,

  coverage: {
    W1: ["Marylebone", "Mayfair", "Soho", "Fitzrovia"],
    W2: ["Bayswater", "Paddington", "Hyde Park"],
    W3: ["Acton", "East Acton"],
    W4: ["Chiswick"],
    W5: ["Ealing", "South Ealing"],
    W6: ["Hammersmith", "Ravenscourt Park"],
    W7: ["Hanwell"],
    W8: ["Kensington"],
    W9: ["Maida Vale", "Warwick Avenue"],
    W10: ["Ladbroke Grove", "North Kensington"],
    W11: ["Holland Park", "Notting Hill"],
    W12: ["Shepherd's Bush", "White City"],
    W13: ["West Ealing"],
    W14: ["West Kensington", "Barons Court", "Olympia"],

    SW1: ["Westminster", "Victoria", "Pimlico", "Belgravia"],
    SW2: ["Brixton", "Streatham Hill"],
    SW3: ["Chelsea", "Brompton"],
    SW4: ["Clapham"],
    SW5: ["Earl's Court"],
    SW6: ["Fulham", "Parsons Green", "Sands End"],
    SW7: ["South Kensington"],
    SW8: ["Nine Elms", "Vauxhall", "South Lambeth"],
    SW9: ["Stockwell", "Brixton"],
    SW10: ["West Brompton", "World's End"],
    SW11: ["Battersea", "Clapham Junction"],
    SW12: ["Balham"],
    SW13: ["Barnes", "Castelnau"],
    SW14: ["East Sheen", "Mortlake"],
    SW15: ["Putney", "Roehampton"],
    SW16: ["Streatham", "Norbury"],
    SW17: ["Tooting"],
    SW18: ["Wandsworth", "Earlsfield"],
    SW19: ["Wimbledon", "Merton"],
    SW20: ["Raynes Park", "South Wimbledon"],

    NW1: ["Camden Town", "Regent's Park", "Somers Town"],
    NW2: ["Cricklewood", "Neasden", "Dollis Hill"],
    NW3: ["Hampstead", "Swiss Cottage", "Belsize Park"],
    NW4: ["Hendon", "Brent Cross"],
    NW5: ["Kentish Town", "Gospel Oak"],
    NW6: ["Kilburn", "Queen's Park", "West Hampstead"],
    NW7: ["Mill Hill"],
    NW8: ["St John's Wood", "Lisson Grove"],
    NW9: ["Colindale", "Kingsbury", "The Hyde"],
    NW10: ["Harlesden", "Kensal Green", "Willesden", "Park Royal"],
    NW11: ["Golders Green", "Hampstead Garden Suburb"]
  },

  bands: {
    W1: "near",
    W2: "near",
    W3: "near",
    W4: "near",
    W5: "near",
    W6: "core",
    W7: "near",
    W8: "core",
    W9: "near",
    W10: "core",
    W11: "core",
    W12: "core",
    W13: "near",
    W14: "core",

    SW1: "near",
    SW2: "extended",
    SW3: "core",
    SW4: "near",
    SW5: "core",
    SW6: "core",
    SW7: "core",
    SW8: "near",
    SW9: "extended",
    SW10: "core",
    SW11: "near",
    SW12: "extended",
    SW13: "near",
    SW14: "near",
    SW15: "near",
    SW16: "extended",
    SW17: "extended",
    SW18: "extended",
    SW19: "extended",
    SW20: "extended",

    NW1: "near",
    NW2: "extended",
    NW3: "extended",
    NW4: "extended",
    NW5: "extended",
    NW6: "near",
    NW7: "extended",
    NW8: "near",
    NW9: "extended",
    NW10: "near",
    NW11: "extended"
  },

  locations: {
    Marylebone: {
      slug: "marylebone",
      postcodes: ["W1"]
    },
    Mayfair: {
      slug: "mayfair",
      postcodes: ["W1"]
    },
    Soho: {
      slug: "soho",
      postcodes: ["W1"]
    },
    Fitzrovia: {
      slug: "fitzrovia",
      postcodes: ["W1"]
    },
    Bayswater: {
      slug: "bayswater",
      postcodes: ["W2"]
    },
    Paddington: {
      slug: "paddington",
      postcodes: ["W2"]
    },
    "Hyde Park": {
      slug: "hyde-park",
      postcodes: ["W2"]
    },
    Acton: {
      slug: "acton",
      postcodes: ["W3"]
    },
    "East Acton": {
      slug: "east-acton",
      postcodes: ["W3"]
    },
    Chiswick: {
      slug: "chiswick",
      postcodes: ["W4"]
    },
    Ealing: {
      slug: "ealing",
      postcodes: ["W5"]
    },
    "South Ealing": {
      slug: "south-ealing",
      postcodes: ["W5"]
    },
    Hammersmith: {
      slug: "hammersmith",
      postcodes: ["W6"]
    },
    "Ravenscourt Park": {
      slug: "ravenscourt-park",
      postcodes: ["W6"]
    },
    Hanwell: {
      slug: "hanwell",
      postcodes: ["W7"]
    },
    Kensington: {
      slug: "kensington",
      postcodes: ["W8"]
    },
    "Maida Vale": {
      slug: "maida-vale",
      postcodes: ["W9"]
    },
    "Warwick Avenue": {
      slug: "warwick-avenue",
      postcodes: ["W9"]
    },
    "Ladbroke Grove": {
      slug: "ladbroke-grove",
      postcodes: ["W10"]
    },
    "North Kensington": {
      slug: "north-kensington",
      postcodes: ["W10"]
    },
    "Holland Park": {
      slug: "holland-park",
      postcodes: ["W11"]
    },
    "Notting Hill": {
      slug: "notting-hill",
      postcodes: ["W11"]
    },
    "Shepherd's Bush": {
      slug: "shepherds-bush",
      postcodes: ["W12"]
    },
    "White City": {
      slug: "white-city",
      postcodes: ["W12"]
    },
    "West Ealing": {
      slug: "west-ealing",
      postcodes: ["W13"]
    },
    "West Kensington": {
      slug: "west-kensington",
      postcodes: ["W14"]
    },
    "Barons Court": {
      slug: "barons-court",
      postcodes: ["W14"]
    },
    Olympia: {
      slug: "olympia",
      postcodes: ["W14"]
    },

    Westminster: {
      slug: "westminster",
      postcodes: ["SW1"]
    },
    Victoria: {
      slug: "victoria",
      postcodes: ["SW1"]
    },
    Pimlico: {
      slug: "pimlico",
      postcodes: ["SW1"]
    },
    Belgravia: {
      slug: "belgravia",
      postcodes: ["SW1"]
    },
    Brixton: {
      slug: "brixton",
      postcodes: ["SW2", "SW9"]
    },
    "Streatham Hill": {
      slug: "streatham-hill",
      postcodes: ["SW2"]
    },
    Chelsea: {
      slug: "chelsea",
      postcodes: ["SW3"]
    },
    Brompton: {
      slug: "brompton",
      postcodes: ["SW3"]
    },
    Clapham: {
      slug: "clapham",
      postcodes: ["SW4"]
    },
    "Earl's Court": {
      slug: "earls-court",
      postcodes: ["SW5"]
    },
    Fulham: {
      slug: "fulham",
      postcodes: ["SW6"]
    },
    "Parsons Green": {
      slug: "parsons-green",
      postcodes: ["SW6"]
    },
    "Sands End": {
      slug: "sands-end",
      postcodes: ["SW6"]
    },
    "South Kensington": {
      slug: "south-kensington",
      postcodes: ["SW7"]
    },
    "Nine Elms": {
      slug: "nine-elms",
      postcodes: ["SW8"]
    },
    Vauxhall: {
      slug: "vauxhall",
      postcodes: ["SW8"]
    },
    "South Lambeth": {
      slug: "south-lambeth",
      postcodes: ["SW8"]
    },
    Stockwell: {
      slug: "stockwell",
      postcodes: ["SW9"]
    },
    "West Brompton": {
      slug: "west-brompton",
      postcodes: ["SW10"]
    },
    "World's End": {
      slug: "worlds-end",
      postcodes: ["SW10"]
    },
    Battersea: {
      slug: "battersea",
      postcodes: ["SW11"]
    },
    "Clapham Junction": {
      slug: "clapham-junction",
      postcodes: ["SW11"]
    },
    Balham: {
      slug: "balham",
      postcodes: ["SW12"]
    },
    Barnes: {
      slug: "barnes",
      postcodes: ["SW13"]
    },
    Castelnau: {
      slug: "castelnau",
      postcodes: ["SW13"]
    },
    "East Sheen": {
      slug: "east-sheen",
      postcodes: ["SW14"]
    },
    Mortlake: {
      slug: "mortlake",
      postcodes: ["SW14"]
    },
    Putney: {
      slug: "putney",
      postcodes: ["SW15"]
    },
    Roehampton: {
      slug: "roehampton",
      postcodes: ["SW15"]
    },
    Streatham: {
      slug: "streatham",
      postcodes: ["SW16"]
    },
    Norbury: {
      slug: "norbury",
      postcodes: ["SW16"]
    },
    Tooting: {
      slug: "tooting",
      postcodes: ["SW17"]
    },
    Wandsworth: {
      slug: "wandsworth",
      postcodes: ["SW18"]
    },
    Earlsfield: {
      slug: "earlsfield",
      postcodes: ["SW18"]
    },
    Wimbledon: {
      slug: "wimbledon",
      postcodes: ["SW19"]
    },
    Merton: {
      slug: "merton",
      postcodes: ["SW19"]
    },
    "Raynes Park": {
      slug: "raynes-park",
      postcodes: ["SW20"]
    },
    "South Wimbledon": {
      slug: "south-wimbledon",
      postcodes: ["SW20"]
    },

    "Camden Town": {
      slug: "camden-town",
      postcodes: ["NW1"]
    },
    "Regent's Park": {
      slug: "regents-park",
      postcodes: ["NW1"]
    },
    "Somers Town": {
      slug: "somers-town",
      postcodes: ["NW1"]
    },
    Cricklewood: {
      slug: "cricklewood",
      postcodes: ["NW2"]
    },
    Neasden: {
      slug: "neasden",
      postcodes: ["NW2"]
    },
    "Dollis Hill": {
      slug: "dollis-hill",
      postcodes: ["NW2"]
    },
    Hampstead: {
      slug: "hampstead",
      postcodes: ["NW3"]
    },
    "Swiss Cottage": {
      slug: "swiss-cottage",
      postcodes: ["NW3"]
    },
    "Belsize Park": {
      slug: "belsize-park",
      postcodes: ["NW3"]
    },
    Hendon: {
      slug: "hendon",
      postcodes: ["NW4"]
    },
    "Brent Cross": {
      slug: "brent-cross",
      postcodes: ["NW4"]
    },
    "Kentish Town": {
      slug: "kentish-town",
      postcodes: ["NW5"]
    },
    "Gospel Oak": {
      slug: "gospel-oak",
      postcodes: ["NW5"]
    },
    Kilburn: {
      slug: "kilburn",
      postcodes: ["NW6"]
    },
    "Queen's Park": {
      slug: "queens-park",
      postcodes: ["NW6"]
    },
    "West Hampstead": {
      slug: "west-hampstead",
      postcodes: ["NW6"]
    },
    "Mill Hill": {
      slug: "mill-hill",
      postcodes: ["NW7"]
    },
    "St John's Wood": {
      slug: "st-johns-wood",
      postcodes: ["NW8"]
    },
    "Lisson Grove": {
      slug: "lisson-grove",
      postcodes: ["NW8"]
    },
    Colindale: {
      slug: "colindale",
      postcodes: ["NW9"]
    },
    Kingsbury: {
      slug: "kingsbury",
      postcodes: ["NW9"]
    },
    "The Hyde": {
      slug: "the-hyde",
      postcodes: ["NW9"]
    },
    Harlesden: {
      slug: "harlesden",
      postcodes: ["NW10"]
    },
    "Kensal Green": {
      slug: "kensal-green",
      postcodes: ["NW10"]
    },
    Willesden: {
      slug: "willesden",
      postcodes: ["NW10"]
    },
    "Park Royal": {
      slug: "park-royal",
      postcodes: ["NW10"]
    },
    "Golders Green": {
      slug: "golders-green",
      postcodes: ["NW11"]
    },
    "Hampstead Garden Suburb": {
      slug: "hampstead-garden-suburb",
      postcodes: ["NW11"]
    }
  }
};
