import { isOnRequest } from "../lib/shipping.js";
import { useEffect, useRef } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";

const mxn = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });
const shopLogo = "/assets/gray-c-shop-logo.png?v=20260514-2";

export function MobileChrome({ icon: Icon, name, logo, search, setSearch, searchFocused, setSearchFocused, searchSuggestions, searchSuggesting, onSearch, panteraVisit, itemCount, user, isAdmin, toggleTheme, isDarkTheme, supportHref, supportIsExternal, logout }) {
  const { pathname, search: query } = useLocation();
  const menu = useRef(null);
  useEffect(() => { if (menu.current) menu.current.open = false; }, [pathname, query]);
  const inCatalog = pathname.startsWith("/catalogo") || pathname.startsWith("/producto/");
  const account = user ? "/perfil" : "/login";
  return (
    <>
      <header className="gcs-mobile-header">
        <div className="gcs-mobile-bar">
          <Link to="/" className="gcs-mobile-brand">
            <img src={logo || shopLogo} alt="" width="29" height="29" />
            <span>{name || "Gray C Shop"}</span>
          </Link>
          <div className="gcs-mobile-tools">
            <button type="button" onClick={toggleTheme} aria-label={isDarkTheme ? "Activar modo claro" : "Activar modo oscuro"}>{isDarkTheme ? "☀" : "☾"}</button>
            <Link to="/carrito" aria-label={itemCount ? "Carrito, " + itemCount + " artículos" : "Carrito"}><Icon name="cart"/>{itemCount > 0 && <b>{itemCount}</b>}</Link>
          </div>
        </div>
        <form role="search" aria-label="Buscar en la tienda" className="gcs-mobile-search" onSubmit={onSearch}>
          <input type="search" aria-label="Buscar productos" placeholder="Busca un regalo…" value={search} onChange={event => setSearch(event.target.value)} onFocus={() => setSearchFocused(true)} onBlur={() => window.setTimeout(() => setSearchFocused(false), 160)} />
          <button aria-label="Buscar" type="submit"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="5.4"/><path d="m15 15 4 4"/></svg></button>
          {panteraVisit > 0 && <img key={panteraVisit} className="gcs-mobile-pantera" src="/assets/gray-pantera-caminata.svg" width="50" height="24" alt="" />}
          {searchFocused && search.trim().length >= 2 && (
            <div className="gcs-mobile-suggestions">
              {searchSuggesting && <p>Buscando…</p>}
              {searchSuggestions.slice(0, 4).map(product => <Link key={product.id} onMouseDown={event => event.preventDefault()} onClick={() => setSearchFocused(false)} to={"/producto/" + (product.slug || product.id)}><span>{product.nombre}</span><strong>{mxn.format(product.precio)}</strong></Link>)}
              {!searchSuggesting && <button type="submit">Ver todos los resultados</button>}
            </div>
          )}
        </form>
      </header>
      <nav className="gcs-mobile-dock" aria-label="Navegación móvil">
        <NavLink to="/" end><Icon name="home"/><span>Inicio</span></NavLink>
        <Link to="/catalogo" aria-current={inCatalog ? "page" : undefined}><Icon name="catalog"/><span>Comprar</span></Link>
        <NavLink to={account}><Icon name="profile"/><span>{user ? "Cuenta" : "Entrar"}</span></NavLink>
        <details ref={menu} className="gcs-mobile-more">
          <summary><Icon name="sections"/><span>Más</span></summary>
          <div className="gcs-mobile-menu">
            <Link to="/chat" onClick={() => { menu.current.open = false; }}>Soporte</Link>
            <a href={supportHref} target={supportIsExternal ? "_blank" : undefined} rel={supportIsExternal ? "noreferrer" : undefined}>WhatsApp</a>
            {isAdmin && <Link to="/admin" onClick={() => { menu.current.open = false; }}>Panel administrador</Link>}
            <Link to="/sobre-nosotros" onClick={() => { menu.current.open = false; }}>Sobre la tienda</Link>
            {user && <button type="button" onClick={() => { menu.current.open = false; logout(); }}>Cerrar sesión</button>}
          </div>
        </details>
      </nav>
    </>
  );
}

export function MobileTiles({ products }) {
  return (
    <ul className="gcs-mobile-grid" aria-label="Productos">
      {products.map(product => {
        const photo = product.imagenes?.[0];
        return <li key={product.id}>
          <Link className="gcs-mobile-tile" to={"/producto/" + (product.slug || product.id)}>
            <div className="gcs-mobile-tile__media">
              {photo ? <img src={photo} alt="" loading="lazy" /> : <span className="gcs-mobile-tile__placeholder" aria-label="Sin foto">{product.marca || "Gray C Shop"}</span>}
              {Number(product.descuento) > 0 && <span className="gcs-mobile-tile__sale">−{product.descuento}%</span>}
            </div>
            <div className="gcs-mobile-tile__caption">
              <span>{product.nombre}</span>
              <strong>{mxn.format(product.precio)}</strong>
              {product.envioGratis && product.mostrarEnvioGratis && <small>Envío gratis</small>}
              {Number(product.stock) === 0 && <small>{isOnRequest(product) ? "Por pedido" : "Agotado"}</small>}
            </div>
          </Link>
        </li>;
      })}
    </ul>
  );
}

export function MobileHome({ products, categories }) {
  return <div className="gcs-mobile-home">
    <section className="gcs-mobile-holiday">
      <div><span>✦ Temporada navideña</span><h1>Regalos para todos</h1><Link to="/catalogo">Explorar tienda <span aria-hidden="true">→</span></Link></div>
    </section>
    {!!categories.length && <nav className="gcs-mobile-chips" aria-label="Categorías destacadas">{categories.slice(0, 6).map(category => <Link key={category.id || category.slug} to={"/catalogo?category=" + encodeURIComponent(category.slug)}>{category.nombre}</Link>)}</nav>}
    {!!products.length && <section><h2>Ofertas de temporada</h2><MobileTiles products={products.slice(0, 6)} /></section>}
    <Link className="gcs-mobile-all" to="/catalogo">Ver todos los productos <span aria-hidden="true">→</span></Link>
  </div>;
}

export function MobileCatalog({ activeCategory, activeSearch, activeCategoryName, categories, onCategoryChange, total }) {
  return <div className="gcs-mobile-catalog-head">
    <div><span className="gcs-mobile-eyebrow">✦ Catálogo navideño</span><h1>{activeSearch ? "Resultados de búsqueda" : (activeCategoryName || "Explora la tienda")}</h1><p>{activeSearch ? "«" + activeSearch + "» · " : ""}{total} {total === 1 ? "producto" : "productos"}</p></div>
    <label><span>Categoría</span><select aria-label="Elegir categoría" value={activeCategory} onChange={event => onCategoryChange(event.target.value)}><option value="">Todas</option>{categories.map(category => <option key={category.id} value={category.slug}>{category.nombre}</option>)}</select></label>
  </div>;
}
