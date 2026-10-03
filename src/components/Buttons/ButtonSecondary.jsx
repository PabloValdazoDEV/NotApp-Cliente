export default function ButtonSecondary({
  children = "Click aquí",
  onClick,
  type = "button",
  className = "",
  loading = false,
  loadingText = "",
  disabled = false,
  ...rest
}) {
  const isDisabled = loading || disabled;

  return (
    <button
      {...rest}
      disabled={isDisabled}
      type={type}
      onClick={onClick}
      aria-busy={loading || undefined}
      className={`ux-button ux-button-secondary ${className}`.trim()}
    >
      {loading && loadingText ? (
        loadingText
      ) : loading ? (
        <span className="ux-button-loading" role="status" aria-label="Cargando">
          <div className="w-2 h-2 bg-white rounded-full animate-ping opacity-100 [animation-delay:0s]"></div>
          <div className="w-2 h-2 bg-white rounded-full animate-ping opacity-100 [animation-delay:0.2s]"></div>
          <div className="w-2 h-2 bg-white rounded-full animate-ping opacity-100 [animation-delay:0.4s]"></div>
          <div className="w-2 h-2 bg-white rounded-full animate-ping opacity-100 [animation-delay:0.6s]"></div>
        </span>
      ) : (
        children
      )}
    </button>
  );
}
