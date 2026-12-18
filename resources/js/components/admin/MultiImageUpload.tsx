import { useRef } from "react";
import { ImagePlus, Star, X } from "lucide-react";

export function MultiImageUpload({
  images,
  onChange,
  label = "Product Images",
  max = 4,
}: {
  images: string[];
  onChange: (images: string[]) => void;
  label?: string;
  max?: number;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const remaining = Math.max(0, max - images.length);
    if (remaining === 0) return;
    const accepted = Array.from(files).filter((file) => file.type.startsWith("image/")).slice(0, remaining);
    if (accepted.length === 0) return;
    const dataUrls = await Promise.all(
      accepted.map(
        (file) =>
          new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result || ""));
            reader.readAsDataURL(file);
          }),
      ),
    );
    onChange([...images, ...dataUrls].slice(0, max));
  };

  const removeAt = (index: number) => {
    onChange(images.filter((_, i) => i !== index));
  };

  const setAsMain = (index: number) => {
    if (index <= 0 || index >= images.length) return;
    const selected = images[index];
    onChange([selected, ...images.filter((_, i) => i !== index)]);
  };

  return (
    <div className="grid gap-2">
      <span className="text-sm font-semibold text-foreground">
        {label} <span className="text-xs font-normal text-foreground/55">({images.length}/{max})</span>
      </span>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(event) => handleFiles(event.target.files)}
      />
      <div className="flex flex-wrap gap-3">
        {images.map((src, index) => (
          <div
            key={`${index}-${src.slice(0, 24)}`}
            className="group relative aspect-[4/5] w-24 overflow-hidden rounded-lg border border-border bg-[#FFF0EC]"
          >
            <img src={src} alt={`Product image ${index + 1}`} className="h-full w-full object-cover" />
            {index === 0 ? (
              <span className="absolute bottom-1 left-1 rounded bg-[#C9184A] px-1.5 py-0.5 text-[10px] font-bold text-white shadow-sm">
                Main
              </span>
            ) : (
              <button
                type="button"
                onClick={() => setAsMain(index)}
                title="Set as main image"
                className="absolute bottom-1 left-1 flex items-center gap-0.5 rounded bg-[#1A0A0E]/75 px-1.5 py-0.5 text-[10px] font-bold text-white transition hover:bg-[#C9184A] active:scale-95"
              >
                <Star size={10} /> Set Main
              </button>
            )}
            <button
              type="button"
              onClick={() => removeAt(index)}
              aria-label={`Remove image ${index + 1}`}
              className="absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-md bg-[#1A0A0E]/70 text-white transition hover:bg-[#A43A3A] active:scale-90 sm:opacity-0 sm:group-hover:opacity-100"
            >
              <X size={13} />
            </button>
          </div>
        ))}
        {images.length < max && (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="grid aspect-[4/5] w-24 place-items-center rounded-lg border-2 border-dashed border-[#C9184A]/25 bg-[#FFF8F5] text-[#C9184A] transition hover:border-[#C9184A]/50 hover:bg-[#FFF0EC]/60 active:scale-95"
          >
            <span className="grid gap-1 px-1 text-center">
              <ImagePlus size={20} className="mx-auto" />
              <span className="text-[10px] font-bold leading-tight">Add images</span>
            </span>
          </button>
        )}
      </div>
      <p className="text-xs text-foreground/50">
        Upload up to {max} photos from your device — the first image is the main one. Shoppers can swipe through the rest.
      </p>
    </div>
  );
}
