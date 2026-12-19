CREATE EXTENSION IF NOT EXISTS timescaledb;
CREATE EXTENSION IF NOT EXISTS postgis;

CREATE TABLE IF NOT EXISTS positions (
  ts         timestamptz      NOT NULL,
  vehicle_id text             NOT NULL,
  lon        double precision NOT NULL,
  lat        double precision NOT NULL,
  heading    real,
  speed      real,
  geom       geometry(Point, 4326)
    GENERATED ALWAYS AS (ST_SetSRID(ST_MakePoint(lon, lat), 4326)) STORED
);

SELECT create_hypertable('positions', 'ts', if_not_exists => TRUE);
CREATE INDEX IF NOT EXISTS positions_vehicle_ts ON positions (vehicle_id, ts DESC);
