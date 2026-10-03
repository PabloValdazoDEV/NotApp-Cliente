import { useEffect, useState } from "react";

export default function useFilePreview(file) {
  const [imgSrc, setImgSrc] = useState(null);

  useEffect(() => {
    if (file && file[0]) {
      const newUrl = URL.createObjectURL(file[0]);

      setImgSrc(newUrl);
      return () => URL.revokeObjectURL(newUrl);
    }
  }, [file]);

  return [imgSrc, setImgSrc];
}
