import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { useCart } from "../context/CartContext.jsx";
import { apiFetch } from "../lib/api.js";
import {
  INTERNATIONAL_CHECKOUT_MESSAGE,
  INTERNATIONAL_SHIPPING_MESSAGE,
  buildOrderSupportWhatsappUrl,
  isMexicoCountry
} from "../lib/shipping.js";

const PAYPAL_QR_URL = "/assets/paypal-payment-qr.png";

function statusLabel(status) {
  const value = String(status || "").trim().toLowerCase();
  if (["paid", "pagado"].includes(value)) return "Pagado";
  if (["cancelled", "canceled", "cancelado"].includes(value)) return "Cancelado";
  if (["pending_payment", "pending", "pendiente", "pago_pendiente", "created", "processing"].includes(value)) {
    return "Pendiente por pagar";
  }
  return "Pendiente por pagar";
}

function statusClass(status) {
  const value = String(status || "").trim().toLowerCase();
  if (["paid", "pagado"].includes(value)) return "status-pill status-pill--paid";
  if (["cancelled", "canceled", "cancelado"].includes(value)) return "status-pill status-pill--cancelled";
  return "status-pill status-pill--pending";
}

const initialAddress = {
  calle: "",
  ciudad: "",
  estado: "",
  cp: "",
  pais: "Mexico"
};

export function CheckoutPage() {
  const { token, user } = useAuth();
  const { refreshCart } = useCart();
  const [summary, setSummary] = useState(null);
  const [address, setAddress] = useState(() => ({
    ...initialAddress,
    ...(user?.direccion || {})
  }));
  const [provider, setProvider] = useState("mercadopago");
  const [paymentLinks, setPaymentLinks] = useState({});
  const [couponCode, setCouponCode] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [couponBusy, setCouponBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [order, setOrder] = useState(null);
  const isMexicoShipping = isMexicoCountry(address.pais);
  const checkoutTotal = appliedCoupon?.total ?? summary?.total ?? 0;
  const importTax = Number(summary?.taxImportacion || 0);

  const applyCoupon = async () => {
    if (!couponCode.trim()) {
      setMessage("Escribe un codigo de cupon.");
      return;
    }
    setCouponBusy(true);
    setMessage("");
    try {
      const payload = await apiFetch("/checkout/coupon", { method: "POST", token, body: { code: couponCode } });
      setAppliedCoupon(payload);
      setCouponCode(payload.coupon.code);
      setMessage(`Cupon ${payload.coupon.code} aplicado: ${payload.coupon.percentage}% de descuento.`);
    } catch (error) {
      setAppliedCoupon(null);
      setMessage(error.message);
    } finally {
      setCouponBusy(false);
    }
  };

  useEffect(() => {
    apiFetch("/checkout/summary", { token })
      .then((payload) => setSummary(payload))
      .catch((error) => setMessage(error.message));
  }, [token]);

  useEffect(() => {
    apiFetch("/products/home")
      .then((payload) => setPaymentLinks(payload?.general?.paymentLinks || {}))
      .catch(() => setPaymentLinks({}));
  }, []);

  const buildRedirectUrl = (baseUrl, createdOrder) => {
    if (!baseUrl) {
      return "";
    }

    const text = `Pedido ${createdOrder.id} | Total $${(createdOrder.total || 0).toFixed(2)} | Metodo ${provider}`;
    const isWhatsapp = /wa\.me|whatsapp\.com/i.test(baseUrl);

    try {
      const parsed = new URL(baseUrl);
      if (isWhatsapp) {
        parsed.searchParams.set("text", text);
      } else {
        parsed.searchParams.set("orderId", createdOrder.id);
        parsed.searchParams.set("provider", provider);
      }
      return parsed.toString();
    } catch {
      return baseUrl;
    }
  };

  const continueWithProvider = async (createdOrder) => {
    if (provider === "paypal") {
      window.location.href = buildRedirectUrl(PAYPAL_QR_URL, createdOrder);
      return;
    }

    const customLink = paymentLinks?.[provider] || "";
    const redirectLink = buildRedirectUrl(customLink, createdOrder);

    if (redirectLink) {
      window.location.href = redirectLink;
      return;
    }

    setMessage("No hay un link de pago configurado para este metodo. Elige otro metodo o contacta soporte.");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    setMessage("");

    try {
      const payload = await apiFetch("/checkout/orders", {
        method: "POST",
        token,
        body: {
          direccion: address,
          proveedorPago: provider,
          couponCode: appliedCoupon?.coupon?.code || ""
        }
      });

      setOrder(payload.order);
      await refreshCart();
      if (!isMexicoCountry(address.pais)) {
        setMessage(INTERNATIONAL_CHECKOUT_MESSAGE);
        return;
      }
      await continueWithProvider(payload.order);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (!summary?.items?.length) {
    return (
      <div className="empty-state">
        <p>No hay productos listos para checkout.</p>
        <Link to="/catalogo" className="button button--primary">
          Ir al catalogo
        </Link>
      </div>
    );
  }

  return (
    <div className="checkout-layout">
      <form className="section-card" onSubmit={handleSubmit}>
        <div className="section-heading">
          <div>
            <p className="section-label">Checkout</p>
            <h1>Confirma tu direccion y metodo de pago</h1>
          </div>
        </div>

        <div className="form-grid form-grid--wide">
          <label>
            Calle
            <input value={address.calle} onChange={(event) => setAddress((current) => ({ ...current, calle: event.target.value }))} required />
          </label>
          <label>
            Ciudad
            <input value={address.ciudad} onChange={(event) => setAddress((current) => ({ ...current, ciudad: event.target.value }))} required />
          </label>
          <label>
            Estado
            <input value={address.estado} onChange={(event) => setAddress((current) => ({ ...current, estado: event.target.value }))} required />
          </label>
          <label>
            Codigo postal
            <input value={address.cp} onChange={(event) => setAddress((current) => ({ ...current, cp: event.target.value }))} required />
          </label>
        </div>

        <label>
          Pais
          <input value={address.pais} onChange={(event) => setAddress((current) => ({ ...current, pais: event.target.value }))} required />
        </label>

        <div className="section-heading section-heading--compact">
          <div>
            <p className="section-label">Pago</p>
            <h2>Selecciona tu metodo</h2>
          </div>
        </div>

        <div className="payment-grid">
          {[
            {
              id: "mercadopago",
              title: "Mercado Pago",
              description: "Pago seguro por Mercado Pago",
              logoSrc: "/assets/payment-mercadopago.png",
              logoAlt: "Mercado Pago"
            },
            {
              id: "paypal",
              title: "PayPal",
              description: "Medio de pago oficial y seguro",
              logoSrc: "/assets/payment-paypal-wide.png",
              logoAlt: "PayPal"
            },
            {
              id: "stripe",
              title: "Tarjeta",
              description: "VISA y MASTERCARD con pagos seguros y protegidos (Apple Pay, Google Pay, Link)",
              logoSrc: "/assets/payment-cards-wallets.png",
              logoAlt: "Visa, Mastercard, American Express, Apple Pay y Google Pay"
            }
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              className={`payment-card ${provider === item.id ? "is-selected" : ""}`}
              onClick={() => setProvider(item.id)}
            >
              <span className="payment-card__top">
                <strong>{item.title}</strong>
                <span className="payment-card__logos" aria-label={`Logos de ${item.title}`}>
                  <img src={item.logoSrc} alt={item.logoAlt} />
                </span>
              </span>
              <span>{item.description}</span>
            </button>
          ))}
        </div>

        <div className="checkout-coupon">
          <div><span className="checkout-coupon__icon">%</span><div><strong>¿Tienes un cupón?</strong><small>Aplícalo antes de continuar al pago.</small></div></div>
          <div className="checkout-coupon__controls">
            <input value={couponCode} onChange={(event) => { setCouponCode(event.target.value.toUpperCase()); setAppliedCoupon(null); }} placeholder="CÓDIGO" maxLength="24" />
            <button type="button" className="button button--ghost" onClick={applyCoupon} disabled={couponBusy}>{couponBusy ? "Validando..." : "Aplicar"}</button>
          </div>
          {appliedCoupon && <p>✓ Ahorraste ${appliedCoupon.discount.toFixed(2)} con {appliedCoupon.coupon.code}</p>}
        </div>

        {!isMexicoShipping && (
          <div className="shipping-support-card">
            <strong>{INTERNATIONAL_SHIPPING_MESSAGE}</strong>
            <span>{INTERNATIONAL_CHECKOUT_MESSAGE}</span>
          </div>
        )}

        {message && <p className="inline-message">{message}</p>}

        <div className="checkout-actions">
          <button type="submit" className="button button--primary" disabled={submitting}>
            {submitting ? "Generando pedido..." : "Crear pedido y continuar"}
          </button>
        </div>
      </form>

      <aside className="section-card order-summary">
        <p className="section-label">Resumen del pedido</p>
        <div className="list-stack">
          {summary.items.map((item) => (
            <article key={item.productoId} className="mini-item">
              <strong>{item.nombre}</strong>
              {item.variante?.abasto?.label && <small>{item.variante.abasto.label}</small>}
              <span>
                {item.cantidad} x ${item.precio.toFixed(2)}
              </span>
            </article>
          ))}
        </div>
        <div className="summary-row">
          <span>Subtotal</span>
          <strong>${(summary.total - importTax).toFixed(2)}</strong>
        </div>
        {importTax > 0 && <div className="summary-row"><span>Tax de importación (estimado)</span><strong>${importTax.toFixed(2)}</strong></div>}
        <div className="summary-row">
          <span>Envio</span>
          <strong>{isMexicoShipping ? "$0.00" : "Variable"}</strong>
        </div>
        <div className="summary-row summary-row--total">
          <span>{appliedCoupon ? "Total antes del descuento" : "Total"}</span>
          <strong>${summary.total.toFixed(2)}</strong>
        </div>
        {appliedCoupon && <><div className="summary-row summary-row--discount"><span>Cupón {appliedCoupon.coupon.code} ({appliedCoupon.coupon.percentage}%)</span><strong>-${appliedCoupon.discount.toFixed(2)}</strong></div><div className="summary-row summary-row--total"><span>Total con descuento</span><strong>${checkoutTotal.toFixed(2)}</strong></div></>}

        {order && (
          <div className="status-box">
            <strong>Pedido creado</strong>
            <span>{order.id}</span>
            <span className={statusClass(order.estado)}>{statusLabel(order.estado)}</span>
            {!isMexicoCountry(order.direccionEnvio?.pais || order.direccion?.pais || address.pais) && (
              <>
                <span>{INTERNATIONAL_CHECKOUT_MESSAGE}</span>
                <a
                  className="button button--primary"
                  href={buildOrderSupportWhatsappUrl(order, { address })}
                  target="_blank"
                  rel="noreferrer"
                >
                  Soporte
                </a>
              </>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}
