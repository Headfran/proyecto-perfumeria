import type { Banner, Product, StoreSettings } from "@/types";

/**
 * Datos de demostración PARFUMS.
 * Mismos perfumes del diseño HTML, adaptados al tipo Product del proyecto.
 */
export const MOCK_PRODUCTS: Product[] = [
  {
    id: "p-oud-noir-majeste",
    name: "Oud Noir Majesté",
    brand: "Privé Collection",
    category: "Árabes",
    family: "Oud Imperial",
    notes: {
      top: ["Azafrán de Irán", "Pimienta Rosa", "Bergamota Negra"],
      heart: ["Oud de Assam", "Rosa de Damasco", "Incienso de Omán"],
      base: ["Ámbar Gris", "Cuero Toscano", "Madera de Sándalo"],
    },
    description:
      "Una composición nocturna e hipnótica que rinde homenaje al oro negro de Oriente. El oud ahumado de Assam se funde con rosa damascena oscura y un velo de incienso sagrado.",
    sizeMl: 100,
    price: 285,
    stock: 8,
    image:
      "https://images.unsplash.com/photo-1594035910387-fea47794261f?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: "p-ambre-celeste",
    name: "Ambre Céleste",
    brand: "Atelier Doré",
    category: "Árabes",
    family: "Ámbar Especiado",
    notes: {
      top: ["Cardamomo Verde", "Canela de Ceilán", "Nuez Moscada"],
      heart: ["Resina de Ládano", "Mirra", "Vainilla de Madagascar"],
      base: ["Ámbar Dorado", "Benjuí de Siam", "Haba Tonka"],
    },
    description:
      "Calidez aterciopelada envuelta en especias doradas. Una estela opulenta y envolvente que evoca palacios iluminados por velas bajo el cielo del desierto.",
    sizeMl: 100,
    price: 240,
    stock: 10,
    image:
      "https://images.unsplash.com/photo-1541643600914-78b084683601?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: "p-nuit-de-santal",
    name: "Nuit de Santal",
    brand: "Maison Nocturne",
    category: "Unisex",
    family: "Oriental Amaderado",
    notes: {
      top: ["Enebro", "Ciprés Oscuro", "Pimienta Negra"],
      heart: ["Sándalo de Mysore", "Iris Pallida", "Madera de Guayaco"],
      base: ["Cedro del Atlas", "Vetiver Ahumado", "Almizcle Blanco"],
    },
    description:
      "El sándalo cremoso de Mysore se encuentra con el misterio del cedro del Atlas y un susurro de iris empolvado. Elegancia silenciosa y magnética.",
    sizeMl: 75,
    price: 260,
    stock: 12,
    image:
      "https://images.unsplash.com/photo-1523293182086-7651a899d37f?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: "p-rose-de-velours",
    name: "Rose de Velours",
    brand: "Privé Collection",
    category: "Dama",
    family: "Floral Nocturno",
    notes: {
      top: ["Grosella Negra", "Lichi Oscuro", "Mandarina Roja"],
      heart: ["Rosa Turca", "Jazmín Sambac", "Geranio"],
      base: ["Pachulí de Indonesia", "Madera de Cachemira", "Almizcle"],
    },
    description:
      "Una rosa profunda y aterciopelada cosechada al anochecer, realzada con grosella negra y un fondo seductor de pachulí oscuro y almizcle.",
    sizeMl: 100,
    price: 225,
    stock: 14,
    image:
      "https://images.unsplash.com/photo-1588405748880-12d1d2a59f75?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: "p-elixir-de-sultan",
    name: "Élixir du Sultan",
    brand: "Héritage Royal",
    category: "Árabes",
    family: "Oud Imperial",
    notes: {
      top: ["Azafrán Real", "Clavo de Olor", "Naranja Amarga"],
      heart: ["Oud Envejecido", "Miel de Azahar", "Papiro"],
      base: ["Ámbar Gris", "Cuero Oscuro", "Vainilla Bourbon"],
    },
    description:
      "La joya de la casa. Un elixir majestuoso que combina oud envejecido, miel silvestre y resinas preciosas en un frasco diseñado para perdurar en la memoria.",
    sizeMl: 100,
    price: 320,
    stock: 16,
    image:
      "https://images.unsplash.com/photo-1592945403244-b3fbafd7f539?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: "p-cuir-imperial",
    name: "Cuir Impérial",
    brand: "Maison Nocturne",
    category: "Caballero",
    family: "Oriental Amaderado",
    notes: {
      top: ["Tomillo Blanco", "Frambuesa Negra", "Azafrán"],
      heart: ["Olíbano", "Jazmín Nocturno", "Gamuza"],
      base: ["Cuero Negro", "Madera de Ámbar", "Abedul Ahumado"],
    },
    description:
      "Fuerza y sofisticación en perfecta armonía. Un cuero fino y especiado suavizado por flores oscuras y maderas nobles de proyección inconfundible.",
    sizeMl: 100,
    price: 270,
    stock: 8,
    image:
      "https://images.unsplash.com/photo-1615634260167-c8cdede054de?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: "p-bergamote-dor",
    name: "Bergamote d'Or",
    brand: "Atelier Doré",
    category: "Unisex",
    family: "Cítrico Aromático",
    notes: {
      top: ["Bergamota de Calabria", "Yuzu", "Neroli"],
      heart: ["Té Negro Ahumado", "Lavanda Francesa", "Salvia"],
      base: ["Ámbar Blanco", "Cedro de Virginia", "Vetiver"],
    },
    description:
      "Frescura luminosa con alma nocturna. La bergamota de Calabria resplandece sobre un corazón aromático de té negro y un fondo elegante de ámbar claro.",
    sizeMl: 100,
    price: 195,
    stock: 10,
    image:
      "https://images.unsplash.com/photo-1547887537-6158d64c35b3?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: "p-jasmin-minuit",
    name: "Jasmin de Minuit",
    brand: "Héritage Royal",
    category: "Dama",
    family: "Floral Nocturno",
    notes: {
      top: ["Pera Oscura", "Pimienta Rosa", "Flor de Azahar"],
      heart: ["Jazmín Sambac", "Nardo de Grasse", "Ylang-Ylang"],
      base: ["Ámbar Gris", "Sándalo Australiano", "Vainilla"],
    },
    description:
      "Un tributo a la flor que solo revela su secreto bajo la luna. Jazmín sambac embriagador entrelazado con nardo cremoso y ámbar gris.",
    sizeMl: 75,
    price: 250,
    stock: 12,
    image:
      "https://images.unsplash.com/photo-1587017539504-67cfbddac569?auto=format&fit=crop&w=900&q=80",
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