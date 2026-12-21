-- =====================================================================
--  Base de datos: GuiaTuristicaBD  (MySQL 8.0.16 o superior / MariaDB 10.5 o superior)
--
--  Este archivo se puede usar de dos formas:
--    1) Automática:  npm run db:init   (crea la base, las tablas y carga los datos iniciales)
--    2) Manual:      importarlo en MySQL Workbench o phpMyAdmin (solo crea la estructura vacía)
--
--  Se puede ejecutar varias veces sin romper nada.
-- =====================================================================

CREATE DATABASE IF NOT EXISTS GuiaTuristicaApurimac CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE GuiaTuristicaApurimac;

-- Usuarios de la plataforma (la contraseña se guarda siempre como hash bcrypt)
CREATE TABLE IF NOT EXISTS usuarios (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  nombre        VARCHAR(80)  NOT NULL,
  email         VARCHAR(120) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  rol           VARCHAR(10)  NOT NULL DEFAULT 'usuario',
  creado_en     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_usuarios_email UNIQUE (email),
  CONSTRAINT chk_usuarios_rol CHECK (rol IN ('usuario', 'admin'))
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS categorias (
  id     VARCHAR(30) PRIMARY KEY,
  nombre VARCHAR(60) NOT NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS provincias (
  nombre        VARCHAR(40) PRIMARY KEY,
  celebraciones TEXT
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS distritos (
  id        CHAR(6)      PRIMARY KEY,               -- código UBIGEO, ej. 030101
  nombre    VARCHAR(80)  NOT NULL,
  provincia VARCHAR(40)  NOT NULL,
  capital   VARCHAR(80),
  recursos  JSON         NOT NULL,                  -- lista de recursos del distrito
  verificar BOOLEAN      NOT NULL DEFAULT FALSE,    -- datos pendientes de confirmar
  geometria JSON         NOT NULL,                  -- polígono GeoJSON para el mapa
  CONSTRAINT fk_distritos_provincia FOREIGN KEY (provincia) REFERENCES provincias (nombre)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS lugares (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  nombre       VARCHAR(120)  NOT NULL,
  categoria_id VARCHAR(30)   NOT NULL,
  provincia    VARCHAR(80)   NOT NULL,
  distrito_id  CHAR(6)       NOT NULL,
  descripcion  TEXT          NOT NULL,
  lat          DOUBLE        NOT NULL,
  lng          DOUBLE        NOT NULL,
  imagen       VARCHAR(500)  NOT NULL,
  horario      VARCHAR(120)  NOT NULL,
  precio       DECIMAL(8,2)  NOT NULL DEFAULT 0,
  rating       DECIMAL(2,1)  NOT NULL DEFAULT 0,
  destacado    BOOLEAN       NOT NULL DEFAULT FALSE,
  creado_en    DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_lugares_categoria FOREIGN KEY (categoria_id) REFERENCES categorias (id),
  CONSTRAINT fk_lugares_distrito  FOREIGN KEY (distrito_id)  REFERENCES distritos (id),
  CONSTRAINT chk_lugares_lat    CHECK (lat BETWEEN -90 AND 90),
  CONSTRAINT chk_lugares_lng    CHECK (lng BETWEEN -180 AND 180),
  CONSTRAINT chk_lugares_precio CHECK (precio >= 0),
  CONSTRAINT chk_lugares_rating CHECK (rating BETWEEN 0 AND 5)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS resenas (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  lugar_id   INT          NOT NULL,
  usuario_id INT          NULL,
  autor      VARCHAR(80)  NOT NULL,
  comentario TEXT         NOT NULL,
  puntaje    TINYINT      NOT NULL,
  creado_en  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_resenas_lugar   FOREIGN KEY (lugar_id)   REFERENCES lugares (id)  ON DELETE CASCADE,
  CONSTRAINT fk_resenas_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios (id) ON DELETE SET NULL,
  CONSTRAINT uq_resena_usuario_lugar UNIQUE (lugar_id, usuario_id),   -- una reseña por usuario y lugar
  CONSTRAINT chk_resenas_puntaje CHECK (puntaje BETWEEN 1 AND 5)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS favoritos (
  usuario_id INT      NOT NULL,
  lugar_id   INT      NOT NULL,
  creado_en  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (usuario_id, lugar_id),
  CONSTRAINT fk_favoritos_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios (id) ON DELETE CASCADE,
  CONSTRAINT fk_favoritos_lugar   FOREIGN KEY (lugar_id)   REFERENCES lugares (id)  ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS sugerencias (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  nombre       VARCHAR(120) NOT NULL,
  categoria_id VARCHAR(30)  NOT NULL,
  distrito_id  CHAR(6)      NOT NULL,
  descripcion  TEXT         NOT NULL,
  email        VARCHAR(120) NOT NULL,
  estado       VARCHAR(12)  NOT NULL DEFAULT 'pendiente',
  usuario_id   INT          NULL,
  creado_en    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_sugerencias_categoria FOREIGN KEY (categoria_id) REFERENCES categorias (id),
  CONSTRAINT fk_sugerencias_distrito  FOREIGN KEY (distrito_id)  REFERENCES distritos (id),
  CONSTRAINT fk_sugerencias_usuario   FOREIGN KEY (usuario_id)   REFERENCES usuarios (id) ON DELETE SET NULL,
  CONSTRAINT chk_sugerencias_estado CHECK (estado IN ('pendiente', 'aprobada', 'rechazada'))
) ENGINE=InnoDB;

-- Reservas de entradas y experiencias, pagadas con PayPal.
-- Los montos se calculan SIEMPRE en el servidor (nunca se aceptan desde el navegador):
--   monto = precio x personas  (en soles) ;  comision = monto x % de comisión ;  monto_operador = monto - comision
-- Estados:  pendiente -> pagado -> liquidado   (o  pendiente -> cancelado  /  pagado -> reembolsado)
-- lugar_nombre guarda el nombre tal como estaba al reservar: si el admin borra el lugar, la reserva se conserva.
CREATE TABLE IF NOT EXISTS reservas (
  id                INT AUTO_INCREMENT PRIMARY KEY,
  usuario_id        INT           NULL,
  lugar_id          INT           NULL,
  lugar_nombre      VARCHAR(120)  NOT NULL,
  fecha_visita      DATE          NOT NULL,
  personas          TINYINT       NOT NULL,
  precio_unitario   DECIMAL(8,2)  NOT NULL,
  monto             DECIMAL(10,2) NOT NULL,           -- total en soles (PEN)
  comision          DECIMAL(10,2) NOT NULL,           -- lo que gana la plataforma
  monto_operador    DECIMAL(10,2) NOT NULL,           -- lo que se transfiere al operador del servicio
  tipo_cambio       DECIMAL(8,4)  NOT NULL,           -- soles por dólar usado en esta reserva
  monto_usd         DECIMAL(10,2) NOT NULL,           -- lo que se cobra en PayPal (USD)
  estado            VARCHAR(12)   NOT NULL DEFAULT 'pendiente',
  paypal_order_id   VARCHAR(64)   NULL,
  paypal_capture_id VARCHAR(64)   NULL,
  creado_en         DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  pagado_en         DATETIME      NULL,
  liquidado_en      DATETIME      NULL,
  reembolsado_en    DATETIME      NULL,
  CONSTRAINT fk_reservas_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios (id) ON DELETE SET NULL,
  CONSTRAINT fk_reservas_lugar   FOREIGN KEY (lugar_id)   REFERENCES lugares (id)  ON DELETE SET NULL,
  CONSTRAINT uq_reservas_paypal_order UNIQUE (paypal_order_id),
  CONSTRAINT chk_reservas_personas CHECK (personas BETWEEN 1 AND 20),
  CONSTRAINT chk_reservas_montos   CHECK (monto > 0 AND comision >= 0 AND monto_operador >= 0 AND comision + monto_operador = monto),
  CONSTRAINT chk_reservas_estado   CHECK (estado IN ('pendiente', 'pagado', 'liquidado', 'cancelado', 'reembolsado')),
  INDEX idx_reservas_estado (estado)
) ENGINE=InnoDB;
