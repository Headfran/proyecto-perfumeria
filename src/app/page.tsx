import { getStorefrontData } from "@/actions/catalog";
import { Storefront } from "@/components/features/Storefront";
import { StoreProvider } from "@/context/StoreContext";
import { buildStorefrontJsonLd, serializeJsonLd } from "@/lib/seo";

// El catálogo se lee en cada petición: refleja los cambios del panel al instante.
export const dynamic = "force-dynamic";

export default async function HomePage() {
  const data = await getStorefrontData();
  const jsonLd = buildStorefrontJsonLd(data);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      <StoreProvider initialData={data}>
        <Storefront />
      </StoreProvider>
    </>
  );
}
