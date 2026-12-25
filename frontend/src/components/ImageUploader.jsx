import { useEffect, useState } from "react";
import { ImagePlus } from "lucide-react";
import { apiData } from "../api/client";

let cachedConfig = null;

async function loadConfig() {
  if (!cachedConfig) cachedConfig = await apiData("/admin/upload-config");
  return cachedConfig;
}

async function uploadFile(file, config) {
  const body = new FormData();
  body.append("file", file);
  body.append("upload_preset", config.uploadPreset);

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${config.cloudName}/image/upload`,
    { method: "POST", body }
  );
  const result = await response.json();

  if (!response.ok || !result.secure_url) {
    throw new Error(result?.error?.message || "Photo upload failed.");
  }
  // Smaller, optimised copy for fast loading
  return result.secure_url.replace("/upload/", "/upload/f_auto,q_auto,w_1200/");
}

// Upload photos from the computer. onUploaded receives a list of URLs.
export default function ImageUploader({ label, multiple = false, onUploaded }) {
  const [config, setConfig] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    loadConfig().then(setConfig).catch(() => setConfig({ enabled: false }));
  }, []);

  async function handleFiles(event) {
    const files = Array.from(event.target.files || []).slice(0, 6);
    event.target.value = "";
    if (!files.length) return;

    setBusy(true);
    setError("");
    try {
      const urls = [];
      for (const file of files) {
        if (file.size > 10 * 1024 * 1024) throw new Error("Each photo must be under 10 MB.");
        urls.push(await uploadFile(file, config));
      }
      onUploaded(urls);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (!config) return null;

  if (!config.enabled) {
    return (
      <small className="upload-note">
        Photo upload is not set up yet. Paste an image link instead.
      </small>
    );
  }

  return (
    <div className="image-uploader">
      <label className="image-uploader-btn">
        <ImagePlus size={16} />
        {busy ? "Uploading..." : label}
        <input
          type="file"
          accept="image/*"
          multiple={multiple}
          onChange={handleFiles}
          disabled={busy}
          hidden
        />
      </label>
      {error && <small className="order-request-error">{error}</small>}
    </div>
  );
}
