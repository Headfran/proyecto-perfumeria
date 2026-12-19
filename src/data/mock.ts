import type { Banner, Product, StoreSettings } from "@/types";

/**
 * Datos de demostración.
 *
 * Las marcas y fotografías de producto son propiedad de sus respectivos
 * titulares y se incluyen únicamente como referencia visual del prototipo.
 * Sustitúyelas por material propio con derechos de uso antes de publicar.
 */
export const MOCK_PRODUCTS: Product[] = [
  {
    id: "p-chanel-no5",
    name: "N°5 Eau de Parfum",
    brand: "Chanel",
    category: "Dama",
    family: "Floral aldehídica",
    notes: {
      top: ["Aldehídos", "Neroli", "Ylang-ylang", "Bergamota"],
      heart: ["Iris", "Jazmín", "Rosa"],
      base: ["Sándalo", "Vetiver", "Almizcle", "Vainilla"],
    },
    description:
      "El bouquet floral que redefinió la feminidad moderna. Un clásico luminoso y envolvente, con una estela inconfundible que permanece en la memoria.",
    sizeMl: 100,
    price: 195,
    stock: 12,
    image: "/images/products/chanel-no5.jpg",
  },
  {
    id: "p-ysl-black-opium",
    name: "Black Opium",
    brand: "Yves Saint Laurent",
    category: "Dama",
    family: "Gourmand oriental",
    notes: {
      top: ["Pera", "Pimienta rosa", "Flor de azahar"],
      heart: ["Café", "Jazmín"],
      base: ["Vainilla", "Pachulí", "Cedro", "Almizcle"],
    },
    description:
      "Una estela adictiva donde el café se funde con la vainilla y la flor blanca. Audaz, cálido y profundamente nocturno.",
    sizeMl: 90,
    price: 175,
    stock: 9,
    image: "/images/products/ysl-black-opium.jpg",
  },
  {
    id: "p-bleu-de-chanel",
    name: "Bleu de Chanel",
    brand: "Chanel",
    category: "Caballero",
    family: "Amaderada aromática",
    notes: {
      top: ["Pomelo", "Limón", "Menta", "Pimienta rosa"],
      heart: ["Jengibre", "Nuez moscada", "Jazmín"],
      base: ["Incienso", "Ámbar", "Cedro", "Sándalo"],
    },
    description:
      "Elegancia sin esfuerzo. Un fresco amaderado de contrastes cítricos y un fondo de incienso que se vuelve indispensable.",
    sizeMl: 100,
    price: 185,
    stock: 11,
    image: "/images/products/bleu-de-chanel.jpg",
  },
  {
    id: "p-versace-eros",
    name: "Eros",
    brand: "Versace",
    category: "Caballero",
    family: "Aromática fougère",
    notes: {
      top: ["Menta", "Manzana verde", "Limón"],
      heart: ["Haba tonka", "Geranio", "Ambroxán"],
      base: ["Vainilla", "Cedro", "Vetiver", "Musgo de roble"],
    },
    description:
      "Vitalidad, seducción y carácter mediterráneo. Una fragancia intensa que combina la frescura de la menta con la calidez de la vainilla.",
    sizeMl: 100,
    price: 125,
    stock: 7,
    image: "/images/products/versace-eros.jpg",
  },
  {
    id: "p-ambre-nuit",
    name: "Ambre Nuit",
    brand: "Aurum Privé",
    category: "Unisex",
    family: "Oriental ámbar",
    notes: {
      top: ["Bergamota", "Pimienta negra"],
      heart: ["Rosa turca", "Azafrán", "Incienso"],
      base: ["Ámbar", "Vainilla bourbon", "Benjuí", "Sándalo"],
    },
    description:
      "La firma olfativa de la casa. Una composición envolvente de ámbar, especias y pétalos oscuros, creada para quienes dejan huella.",
    sizeMl: 100,
    price: 240,
    stock: 4,
    image: "/images/products/ambre-nuit.jpg",
  },
  {
    id: "p-golden-hour",
    name: "Golden Hour",
    brand: "Honeymoon",
    category: "Unisex",
    family: "Floral frutal",
    notes: {
      top: ["Mandarina", "Pera", "Bayas rosas"],
      heart: ["Peonía", "Jazmín", "Rosa"],
      base: ["Almizcle", "Ámbar", "Madera de cachemira"],
    },
    description:
      "La luminosidad de las últimas horas del día en un frasco. Frutas jugosas, flores suaves y un fondo de almizcle dorado.",
    sizeMl: 50,
    price: 95,
    stock: 16,
    image: "/images/products/honeymoon.jpg",
  },
  {
    id: "p-oud-mood",
    name: "Oud Mood",
    brand: "Shuhrah",
    category: "Árabes",
    family: "Oriental amaderada",
    notes: {
      top: ["Azafrán", "Rosa"],
      heart: ["Oud", "Pachulí"],
      base: ["Ámbar", "Vainilla", "Almizcle"],
    },
    description:
      "Una interpretación contemporánea del oud. Profunda, cálida y envolvente, con la nobleza de la rosa y el azafrán.",
    sizeMl: 100,
    price: 145,
    stock: 8,
    image: "/images/products/oud-mood.jpg",
  },
  {
    id: "p-turath",
    name: "Turath",
    brand: "Sultan & Co.",
    category: "Árabes",
    family: "Oriental especiada",
    notes: {
      top: ["Cardamomo", "Azafrán"],
      heart: ["Oud", "Rosa de Taif"],
      base: ["Ámbar gris", "Sándalo", "Almizcle"],
    },
    description:
      "Un aceite de perfume concentrado de inspiración beduina. Heritage, herencia y misterio en una estela íntima y persistente.",
    sizeMl: 12,
    price: 95,
    stock: 6,
    image: "/images/products/turath.jpg",
  },
];

export const MOCK_BANNERS: Banner[] = [
  {
    id: "b-gold",
    title: "El arte de lo esencial",
    subtitle:
      "Fragancias de autor para una estela que se recuerda mucho después de partir.",
    buttonText: "Descubrir la colección",
    link: "#catalogo",
    image: "/images/banners/banner-gold.jpg",
  },
  {
    id: "b-icons",
    title: "Iconos atemporales",
    subtitle:
      "Los grandes clásicos de la alta perfumería, seleccionados para ti.",
    buttonText: "Ver la selección",
    link: "#catalogo",
    image: "/images/banners/banner-icons.jpg",
  },
  {
    id: "b-oud",
    title: "El ritual del oud",
    subtitle:
      "Orientales profundos, especias nobles y una estela que permanece.",
    buttonText: "Explorar la colección",
    link: "#catalogo",
    image: "/images/banners/banner-oud.jpg",
  },
];

export const MOCK_SETTINGS: StoreSettings = {
  currency: "USD",
  exchangeRate: 36.5,
  // Reemplaza este número por el WhatsApp del negocio (con código de país).
  whatsappNumber: "584121234567",
  instagramUrl: "https://www.instagram.com/aurum.parfums/",
  tiktokUrl: "https://www.tiktok.com/@aurum.parfums",
};

/**
 * Credenciales de demostración.
 * TODO: Sustituir este login local por una sesión real cuando exista backend.
 */
export const ADMIN_CREDENTIALS = {
  email: "admin@aurum.com",
  password: "Aurum2026",
} as const;
