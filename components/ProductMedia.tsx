import CategoryArt from "@/components/CategoryArt";
import { categoryArt } from "@/lib/catalog";

export default function ProductMedia({
  product,
  className = "",
}: {
  product: { name: string; imageUrl: string; categorySlug: string };
  className?: string;
}) {
  if (product.imageUrl) {
    return (
      <div className={`relative overflow-hidden bg-mist ${className}`}>
        <img src={product.imageUrl} alt={product.name} className="h-full w-full object-cover" loading="lazy" />
      </div>
    );
  }
  return <CategoryArt art={categoryArt(product.categorySlug)} className={className} />;
}
