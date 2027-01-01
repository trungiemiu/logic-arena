import { useEffect, useState } from "react";
import { MapPin } from "lucide-react";
import { read, save } from "../services/storage";
export type City = {
  id: string;
  city: string;
  country: string;
  desktop: { path: string };
  mobile: { path: string };
  attribution: string;
  source: string;
  licenseUrl: string;
  license: string;
  alt: string;
};
export function CityReveal({
  city: c,
  visible,
  result,
}: {
  city: City;
  visible: boolean;
  result: boolean;
}) {
  const [failed, fail] = useState("");
  return (
    <>
      {visible && failed !== c.id && (
        <img
          className="photo"
          alt={c.alt}
          src={"./backgrounds/" + c.desktop.path}
          srcSet={
            "./backgrounds/" +
            c.mobile.path +
            " 768w, ./backgrounds/" +
            c.desktop.path +
            " 1280w"
          }
          sizes="100vw"
          onError={() => fail(c.id)}
        />
      )}
      <div className={"shade " + (result ? "clear" : "")} />
      <footer>
        <details>
          <summary>© Ảnh</summary>
          <div>
            <a target="_blank" rel="noreferrer" href={c.source}>
              {c.attribution}
            </a>{" "}
            ·{" "}
            <a href={c.licenseUrl || c.source} target="_blank" rel="noreferrer">
              {c.license}
            </a>
          </div>
        </details>
        <div className="city">
          <MapPin size={16} />
          <div>
            <strong>{c.city}</strong>
            <small>{c.country}</small>
          </div>
        </div>
      </footer>
    </>
  );
}
export function FireworksOverlay({ id }: { id: string }) {
  const [active, set] = useState(false);
  useEffect(() => {
    if (
      read("celebrated", "") === id ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    save("celebrated", id);
    set(true);
    const t = setTimeout(() => set(false), 3850);
    return () => clearTimeout(t);
  }, [id]);
  return active ? (
    <div className="fireworks">
      {[14, 75, 32, 83, 51, 9, 68].map((x, k) => (
        <div
          key={k}
          style={{
            left: x + "%",
            top: 12 + ((k * 17) % 48) + "%",
            animationDelay: k * 0.35 + "s",
          }}
        >
          {Array.from({ length: 22 }, (_, i) => (
            <i
              key={i}
              style={{
                rotate: (i * 360) / 22 + "deg",
                background: ["#ffdb69", "#fff", "#94ffef", "#ffb4da"][i % 4],
                animationDelay: k * 0.35 + 0.48 + "s",
              }}
            />
          ))}
        </div>
      ))}
    </div>
  ) : null;
}
