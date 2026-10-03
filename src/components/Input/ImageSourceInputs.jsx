export default function ImageSourceInputs({
  id,
  register,
  setValue,
  name = "file",
  className = "",
  cameraTour,
  galleryTour,
}) {
  const fileInput = register(name);

  const handleCameraChange = (event) => {
    setValue(name, event.target.files, {
      shouldDirty: true,
      shouldValidate: true,
    });
  };

  const activateFile = (event, source) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    document.getElementById(`${id}-${source}`)?.click();
  };

  return (
    <div className={`flex flex-wrap gap-2 ${className}`.trim()}>
      <label
        htmlFor={`${id}-camera`}
        role="button"
        tabIndex={0}
        onKeyDown={(event) => activateFile(event, "camera")}
        data-tour={cameraTour}
        className="notapp-photo-source inline-flex min-h-11 cursor-pointer items-center justify-center rounded-lg border border-gray-300 bg-white px-4 text-xs font-medium text-gray-700 transition hover:bg-gray-100 focus:outline-2 focus:outline-[color:var(--color-primary)] focus:outline-offset-2"
      >
        Hacer foto
      </label>
      <label
        htmlFor={`${id}-gallery`}
        role="button"
        tabIndex={0}
        onKeyDown={(event) => activateFile(event, "gallery")}
        data-tour={galleryTour}
        className="notapp-photo-source inline-flex min-h-11 cursor-pointer items-center justify-center rounded-lg border border-gray-300 bg-white px-4 text-xs font-medium text-gray-700 transition hover:bg-gray-100 focus:outline-2 focus:outline-[color:var(--color-primary)] focus:outline-offset-2"
      >
        Galería
      </label>
      <input
        id={`${id}-gallery`}
        type="file"
        accept="image/*"
        className="hidden"
        {...fileInput}
      />
      <input
        id={`${id}-camera`}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        name={name}
        onChange={handleCameraChange}
      />
    </div>
  );
}
