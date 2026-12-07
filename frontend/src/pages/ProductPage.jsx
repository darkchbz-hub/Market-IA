import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { RatingStars, clampRating } from "../components/RatingStars.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useCart } from "../context/CartContext.jsx";
import { apiFetch } from "../lib/api.js";
import { getShippingVisibilityText, getUserCountry, isOnRequest } from "../lib/shipping.js";

const FALLBACK_IMAGE = "/assets/gray-c-shop-logo.png?v=20260514-2";

function formatMoney(value) {
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN"
  }).format(Number(value || 0));
}

function safeList(value) {
  return Array.isArray(value) ? value.filter(Boolean) : [];
}

function getColorVariant(product) {
  return (Array.isArray(product?.variantes) ? product.variantes : []).find((variant) => variant?.tipo === "color") || null;
}

const SPEC_PREVIEW_LIMIT = 5;

function ProductSpecifications({ features }) {
  const dialog = useRef(null);
  const table = (items) => (
    <table className="product-spec-table" aria-label="Especificaciones del producto">
      <tbody>
        {items.map((feature, index) => {
          const detail = String(feature);
          const colon = detail.indexOf(":");
          const split = colon > 0 && colon <= 36 && !detail.includes("://");
          return (
            <tr key={`${index}-${detail}`}>
              {split ? (
                <>
                  <th scope="row">{detail.slice(0, colon).trim()}</th>
                  <td>{detail.slice(colon + 1).trim()}</td>
                </>
              ) : <td colSpan={2}>{detail}</td>}
            </tr>
          );
        })}
      </tbody>
    </table>
  );

  return (
    <>
      {table(features.slice(0, SPEC_PREVIEW_LIMIT))}
      {features.length > SPEC_PREVIEW_LIMIT && (
        <>
          <button type="button" className="button button--ghost product-spec-more"
            aria-haspopup="dialog" aria-controls="product-spec-dialog"
            onClick={() => dialog.current?.showModal()}>Ver más</button>
          <dialog ref={dialog} id="product-spec-dialog" className="product-spec-dialog"
            aria-labelledby="product-spec-dialog-title"
            onClick={(event) => {
              if (event.target === event.currentTarget) {
                const rect = event.currentTarget.getBoundingClientRect();
                if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) {
                  event.currentTarget.close();
                }
              }
            }}>
            <div className="product-spec-dialog__header">
              <h2 id="product-spec-dialog-title">Características completas</h2>
              <button type="button" autoFocus className="button button--ghost"
                onClick={() => dialog.current?.close()}>Cerrar</button>
            </div>
            {table(features)}
          </dialog>
        </>
      )}
    </>
  );
}

export function ProductPage() {
  const { productId } = useParams();
  const navigate = useNavigate();
  const { token, user, isAuthenticated } = useAuth();
  const location = useLocation();
  const { addToCart } = useCart();
  const [product, setProduct] = useState(null);
  const [comments, setComments] = useState([]);
  const [relatedProducts, setRelatedProducts] = useState([]);
  const [selectedImage, setSelectedImage] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [selectedColor, setSelectedColor] = useState(null);
  const [supplyId, setSupplyId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    setLoading(true);
    setError("");
    setMessage("");

    apiFetch(`/products/${encodeURIComponent(productId)}`, { token })
      .then((payload) => {
        if (!active) return;
        setProduct(payload.product || null);
        setComments(payload.comments || []);
        const family = safeList(payload.product?.variantes?.find(v => v?.tipo === "familia")?.modelos);
        setRelatedProducts(safeList(payload.relatedProducts).filter(item => !family.some(model => model?.slug === item.slug)));
        setSelectedImage(0);
        setQuantity(1);
        setSelectedColor(null);
        setSupplyId(null);
      })
      .catch((requestError) => {
        if (!active) return;
        setProduct(null);
        setComments([]);
        setRelatedProducts([]);
        setError(requestError.message || "No se pudo cargar el producto.");
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [productId, token]);

  const images = useMemo(() => {
    const productImages = safeList(product?.imagenes);
    return productImages.length ? productImages : [FALLBACK_IMAGE];
  }, [product]);

  const featureEntries = useMemo(() => safeList(product?.caracteristicas), [product]);
  const hasGalaxyPhotoCredit = product?.slug === "smartphone-samsung-galaxy-a15-128gb"
    && featureEntries.some((entry) => typeof entry === "string" && entry.includes("PantheraLeo1359531"));
  const productFeatures = hasGalaxyPhotoCredit
    ? featureEntries.filter((entry) => typeof entry !== "string" || !/PantheraLeo1359531|Wikimedia Commons.*CC BY 4\.0/.test(entry))
    : featureEntries;
  const features = hasGalaxyPhotoCredit && !productFeatures.length ? [
    "Pantalla Super AMOLED de 6.5 pulgadas, FHD+ (2340 × 1080), hasta 90 Hz",
    "Almacenamiento de 128 GB, ampliable con microSD de hasta 1 TB",
    "Cámaras traseras: 50 MP principal, 5 MP ultra gran angular y 2 MP macro",
    "Cámara frontal de 13 MP",
    "Batería de 5000 mAh (capacidad típica)",
    "Carga de hasta 25 W por USB-C",
  ] : productFeatures;
  const colorOptions = useMemo(() => safeList(getColorVariant(product)?.opciones), [product]);
  const requiresColor = colorOptions.length > 0;
  const supplyOptions = safeList(product?.variantes?.find(v => v?.tipo === "abasto")?.opciones);
  const supply = supplyOptions.find(v => v.id === supplyId) || supplyOptions[0];
  const variant = { ...(selectedColor ? {color:selectedColor} : {}), ...(supply ? {abasto:{id:supply.id}} : {}) };
  const family = product?.variantes?.find(v => v?.tipo === "familia");
  const familyModels = safeList(family?.modelos)
    .filter(model => typeof model?.nombre === "string" && typeof model?.slug === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(model.slug));
  const hasModelSelector = familyModels.length > 1 && familyModels.some(model => model.slug === product?.slug);
  const reviewAverage = useMemo(() => {
    const ratedComments = comments.map((comment) => clampRating(comment.rating)).filter((rating) => rating > 0);

    if (!ratedComments.length) {
      return clampRating(product?.ratingPromedio);
    }

    return ratedComments.reduce((total, rating) => total + rating, 0) / ratedComments.length;
  }, [comments, product]);
  const reviewCount = comments.length || Number(product?.ratingTotal || 0);
  const maxQuantity = Math.max(1, Math.min(Number(product?.stock || 1), 10));
  const onRequest = isOnRequest(product);
  const canBuy = product && (onRequest || Number(product.stock || 0) > 0);
  const shippingText = getShippingVisibilityText(getUserCountry(user), product);

  const addProductToCart = async () => {
    if (!product) return;
    if (!isAuthenticated) {
      navigate("/login", { state: { from: location } });
      return;
    }
    if (requiresColor && !selectedColor) {
      setMessage("Debes escoger un color antes de agregar este producto.");
      return;
    }

    setBusy(true);
    setMessage("");
    try {
      await addToCart(product.id, quantity, variant);
      setMessage(`${product.nombre} se agrego al carrito.`);
    } catch (cartError) {
      setMessage(cartError.message || "No se pudo agregar al carrito.");
    } finally {
      setBusy(false);
    }
  };

  const buyProductNow = async () => {
    if (!product) return;
    if (!isAuthenticated) {
      navigate("/login", { state: { from: location } });
      return;
    }
    if (requiresColor && !selectedColor) {
      setMessage("Debes escoger un color antes de continuar con la compra.");
      return;
    }

    setBusy(true);
    setMessage("");
    try {
      await addToCart(product.id, quantity, variant, onRequest);
      navigate("/checkout");
    } catch (cartError) {
      setMessage(cartError.message || "No se pudo iniciar la compra.");
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="page-stack">
        <section className="section-card product-detail-loading">
          <div className="skeleton-card" />
          <div className="skeleton-card" />
        </section>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="page-stack">
        <section className="section-card status-card status-card--clean">
          <p className="section-label">Producto</p>
          <h1>No pudimos abrir este producto</h1>
          <p className="muted-text">{error || "El producto ya no esta disponible o cambio de direccion."}</p>
          <div className="hero-actions">
            <Link to="/catalogo" className="button button--primary">
              Volver al catalogo
            </Link>
            <Link to="/chat" className="button button--ghost">
              Contactar soporte
            </Link>
          </div>
        </section>
      </div>
    );
  }

  const detailCategory = product.categoria || "Producto";
  const showDetailCategory = !/^tecnolog[i\u00ed]a$/i.test(detailCategory.trim());

  return (
    <div className="page-stack">
      <section className={`product-detail-shell product-detail-shell--focused${safeList(product.imagenes).length ? "" : " gcs-mobile-no-photo"}`}>
        <article className="product-gallery">
          <div className="product-gallery__main">
            <img src={images[selectedImage] || FALLBACK_IMAGE} alt={product.nombre} />
          </div>
          {images.length > 1 && (
            <div className="product-gallery__thumbs" aria-label="Imagenes del producto">
              {images.map((image, index) => (
                <button
                  key={`${image}-${index}`}
                  type="button"
                  className={index === selectedImage ? "is-active" : ""}
                  onClick={() => setSelectedImage(index)}
                >
                  <img src={image} alt={`${product.nombre} ${index + 1}`} />
                </button>
              ))}
            </div>
          )}
        </article>

        <article className="product-summary product-summary--focused">
          {(showDetailCategory || product.marca) && (
            <div className="product-detail-meta">
              {showDetailCategory && <span>{detailCategory}</span>}
              {product.marca && <span>{product.marca}</span>}
            </div>
          )}
          <h1>{product.nombre}</h1>
          {product.mostrarSelloOficial && product.vendedorOficial && (
            <div className="official-seller-badge" aria-label={`Vendedor oficial ${product.vendedorOficial}`}>
              <img className="official-seller-badge__icon" src="/assets/verified-badge.png?v=20260628-clean" alt="" />
              <span>Vendedor oficial: {product.vendedorOficial}</span>
            </div>
          )}
          {(reviewCount > 0 || Number(product.vendidos) > 0) && (
            <div className="rating-row">
              {reviewCount > 0 && (
                <>
                  <RatingStars rating={reviewAverage} label={`Promedio ${reviewAverage.toFixed(1)} de 5 estrellas`} />
                  <strong>{reviewAverage.toFixed(1)} / 5</strong>
                  <span>{reviewCount} {reviewCount === 1 ? "opinión" : "opiniones"}</span>
                </>
              )}
              {Number(product.vendidos) > 0 && <span>{product.vendidos} vendidos</span>}
            </div>
          )}
          <p className="muted-text">{product.descripcionCorta || product.descripcion || "Producto publicado en catalogo."}</p>
          <div className="product-buy-fields">
          {hasModelSelector && (
            <label className="quantity-picker">{family.atributo === "pulgadas" ? "Tamaño" : "Modelo"}
              <select value={product.slug} disabled={busy} onChange={event => {
                const model = familyModels.find(item => item.slug === event.target.value);
                if (model && model.slug !== product.slug) navigate("/producto/" + encodeURIComponent(model.slug));
              }}>
                {familyModels.map(model => <option key={model.slug} value={model.slug}>{model.nombre}</option>)}
              </select>
            </label>
          )}
          <div className="product-detail-price">
            {!supply && product.precioOriginal > product.precio && <small>{formatMoney(product.precioOriginal)}</small>}
            <strong aria-live="polite">{formatMoney(supply ? supply.totalCents / 100 : product.precio)}</strong>
            {!supply && product.descuento > 0 && <span>{product.descuento}% off</span>}
          </div>
          <div className="purchase-panel__info">
            <span>{onRequest ? "Por pedido" : !canBuy ? "Agotado" : supply ? "Por pedido" : Number(product.stock) === 1 ? "1 disponible" : `${product.stock} disponibles`}</span>
            {shippingText && <span>{shippingText}</span>}
            {(supply?.plazo || product.fechaEstimada) && <span>{supply?.plazo || product.fechaEstimada}</span>}
          </div>

          {supply && (
            <>
              <label className="quantity-picker">Opción de envío
                <select value={supply.id} onChange={event => setSupplyId(event.target.value)}>
                  {supplyOptions.map(o => <option key={o.id} value={o.id}>{o.label} · {formatMoney(o.totalCents / 100)}</option>)}
                </select>
              </label>
              {supply.incluyeTax && <p className="muted-text">El precio final incluye el cargo de importación estimado. Verás el desglose antes de pagar.</p>}
            </>
          )}
          {requiresColor && (
            <div className={`product-color-picker${message.includes("color") && !selectedColor ? " needs-attention" : ""}`}>
              <strong>Selecciona un color</strong>
              <div className="product-color-grid">
                {colorOptions.map((color) => (
                  <button
                    key={color.nombre}
                    type="button"
                    className={`product-color-swatch${selectedColor?.nombre === color.nombre ? " is-selected" : ""}`}
                    onClick={() => {
                      setSelectedColor(color);
                      setMessage("");
                    }}
                    aria-label={`Color ${color.nombre}`}
                  >
                    <span style={{ background: color.hex || "#cbd5e1" }} />
                    <small>{color.nombre}</small>
                  </button>
                ))}
              </div>
              {selectedColor ? (
                <p className="selected-color-name">Color elegido: {selectedColor.nombre}</p>
              ) : (
                <p className="selected-color-name selected-color-name--warning">Debes escoger un color para continuar.</p>
              )}
            </div>
          )}

          {onRequest ? (
            <div className="product-summary__actions">
              <button type="button" className="button button--primary" disabled={busy} onClick={buyProductNow}>Comprar ahora</button>
            </div>
          ) : <>
          <label className="quantity-picker">
            Cantidad
            <select value={quantity} onChange={(event) => setQuantity(Number(event.target.value))} disabled={!canBuy}>
              {Array.from({ length: maxQuantity }, (_, index) => index + 1).map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </label>

          <div className="product-summary__actions">
            <button type="button" className="button button--primary" disabled={!canBuy || busy} onClick={addProductToCart}>
              {busy ? "Agregando..." : "Agregar al carrito"}
            </button>
            <button type="button" className="button button--ghost" disabled={!canBuy || busy} onClick={buyProductNow}>
              Comprar ahora
            </button>
          </div>
          <p className="product-buy-help muted-text">Pago seguro <span aria-hidden="true">·</span> <Link to="/chat">Soporte de compra</Link></p>
          </>}
          {message && <p className="inline-message" role="status">{message}</p>}
          </div>
        </article>
      </section>

      <section className="product-detail-info product-detail-info--horizontal">
        {hasGalaxyPhotoCredit && images.length > 0 && (
          <details className="muted-text">
            <summary>Créditos de imagen</summary>
            <small className="muted-text">
              Foto de referencia: <a href="https://commons.wikimedia.org/wiki/File:Samsung_Galaxy_A40_und_Samsung_Galaxy_A15_20240529_HOF7494_RAW-Export_cens_(cropped).png" target="_blank" rel="noopener noreferrer">PantheraLeo1359531</a>
              {" · "}<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>
              {" · Recorte del autor"}
            </small>
          </details>
        )}
        <article className="detail-card product-info-row">
          <div className="product-info-row__head">
            <p className="section-label">Descripcion</p>
            <h2>Detalles del producto</h2>
          </div>
          <div className="product-info-row__body">
            <p className="muted-text">{product.descripcion || product.descripcionCorta || "Sin descripcion adicional por ahora."}</p>
          </div>
        </article>
        <article className="detail-card product-info-row">
          <div className="product-info-row__head">
            <p className="section-label">Caracteristicas</p>
            <h2>Lo mas importante</h2>
          </div>
          <div className="product-info-row__body">
            {features.length ? (
              <ProductSpecifications key={product.id} features={features} />
            ) : (
              <p className="muted-text">Este producto aun no tiene caracteristicas extra.</p>
            )}
          </div>
        </article>
        <article className="detail-card product-info-row">
          <div className="product-info-row__head">
            <p className="section-label">Compra segura</p>
            <h2>Envio y garantia</h2>
          </div>
          <div className="product-info-row__body shipping-info-row">
            <div className="shipping-info-item">
              <strong>Garantia</strong>
              <p className="muted-text">{product.garantia || "Garantia segun condiciones del vendedor."}</p>
            </div>
            <div className="shipping-info-item">
              <strong>Envio y devoluciones</strong>
              <p className="muted-text">{product.devolucion || "Puedes contactar soporte para dudas sobre entrega o devoluciones."}</p>
            </div>
          </div>
        </article>
      </section>

      <section className="section-card">
        <div className="section-heading section-heading--compact">
          <div>
            <p className="section-label">Opiniones</p>
            <h2>Comentarios de clientes</h2>
          </div>
          <div className="review-summary">
            <RatingStars rating={reviewAverage} label={`Promedio ${reviewAverage.toFixed(1)} de 5 estrellas`} />
            <strong>{reviewAverage.toFixed(1)}</strong>
            <span>{reviewCount} reseñas</span>
          </div>
        </div>
        {comments.length ? (
          <div className="review-list">
            {comments.map((comment) => (
              <article key={comment.id} className="mini-item mini-item--wide">
                <div className="review-item__head">
                  <strong>{comment.nickname || comment.usuario || "Cliente"}</strong>
                  <span>
                    <RatingStars rating={comment.rating} label={`${Number(comment.rating || 0).toFixed(1)} de 5 estrellas`} compact />
                    {Number(comment.rating || 0).toFixed(1)} / 5
                  </span>
                </div>
                <p>{comment.comentario}</p>
                {comment.imagenes?.length > 0 && (
                  <div className="review-image-grid">
                    {comment.imagenes.map((image, index) => (
                      <img key={`${comment.id}-${index}`} src={image} alt={`Imagen reseña ${index + 1}`} />
                    ))}
                  </div>
                )}
              </article>
            ))}
          </div>
        ) : (
          <p className="muted-text">Aun no hay opiniones para este producto.</p>
        )}
        {false ? (
          <form className="review-form" onSubmit={submitReview}>
            <label>
              Calificacion
              <select value={reviewForm.rating} onChange={(event) => setReviewForm((current) => ({ ...current, rating: event.target.value }))}>
                <option value="5">5 estrellas</option>
                <option value="4">4 estrellas</option>
                <option value="3">3 estrellas</option>
                <option value="2">2 estrellas</option>
                <option value="1">1 estrella</option>
              </select>
            </label>
            <label>
              Tu opinion
              <textarea
                rows="3"
                value={reviewForm.comentario}
                onChange={(event) => setReviewForm((current) => ({ ...current, comentario: event.target.value }))}
                placeholder="Cuéntanos como fue tu experiencia con este producto"
              />
            </label>
            <button type="submit" className="button button--primary" disabled={busy}>
              Publicar opinion
            </button>
          </form>
        ) : (
          <p className="muted-text">Para escribir una reseña, entra a tu cuenta y abre el producto desde tu historial de compras.</p>
        )}
      </section>

      {relatedProducts.length > 0 && (
        <section className="section-card product-related" aria-labelledby="product-related-title">
          <div className="product-related__heading">
            <h2 id="product-related-title">También podría gustarte</h2>
            <Link to="/catalogo" className="product-related__catalog">Ver catálogo <span aria-hidden="true">→</span></Link>
          </div>
          <ul className="product-related__grid">
            {relatedProducts.slice(0, 4).map((item) => {
              const image = item.imagenes?.[0];
              const price = Number(item.precio);
              return (
                <li key={item.id}>
                  <Link to={`/producto/${item.slug || item.id}`} className="product-related__card">
                    <div className="product-related__media">
                      <span aria-hidden="true">Sin foto</span>
                      {image && <img src={image} alt="" loading="lazy" decoding="async" onError={(event) => { event.currentTarget.hidden = true; }} />}
                    </div>
                    <div className="product-related__body">
                      <h3>{item.nombre}</h3>
                      <div className="product-related__bottom">
                        <strong>{Number.isFinite(price) && price > 0 ? formatMoney(price) : "Ver precio"}</strong>
                        <span aria-hidden="true">→</span>
                      </div>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
