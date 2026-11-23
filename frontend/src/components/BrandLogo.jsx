export default function BrandLogo({
  className = "",
  variant = "horizontal",
  theme = "light",
  ...props
}) {
  let src = "/parkmitra-logo.png"

  if (variant === "icon") {
    src = "/parkmitra-icon.png"
  } else if (variant === "stacked") {
    src =
      theme === "dark"
        ? "/parkmitra-logo-stacked-white.png"
        : "/parkmitra-logo-stacked.png"
  } else {
    src =
      theme === "dark"
        ? "/parkmitra-logo-white.png"
        : "/parkmitra-logo.png"
  }

  return (
    <img
      src={src}
      alt="ParkMitra"
      width={variant === "stacked" ? "594" : "829"}
      height={variant === "stacked" ? "343" : "144"}
      className={className}
      {...props}
    />
  )
}
