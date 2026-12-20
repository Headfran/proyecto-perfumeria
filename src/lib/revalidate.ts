import { revalidatePath } from "next/cache";

/**
 * Invalida la tienda pública y el panel tras una mutación. Las páginas son
 * dinámicas, pero revalidatePath además limpia el Router Cache del cliente y
 * garantiza que la siguiente navegación muestre los datos nuevos.
 */
export function revalidateStorefrontAndAdmin(): void {
  revalidatePath("/");
  revalidatePath("/admin");
}
