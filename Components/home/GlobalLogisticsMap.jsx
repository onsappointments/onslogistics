"use client";

import Link from "next/link";
import {
  ComposableMap,
  Geographies,
  Geography,
  Marker,
  Line,
  ZoomableGroup,
} from "react-simple-maps";
import styles from "./renewal/home.module.css";

// Keep the existing map source, ports and illustrative trade corridors.
const geoUrl = "/world.geojson";
const ports = [
  { name: "New York", coordinates: [-74.006, 40.7128] },
  { name: "Rotterdam", coordinates: [4.4777, 51.9244] },
  { name: "Mundra", coordinates: [69.7197, 22.8395], label: { x: 8, y: -10 } },
  { name: "Nhava Sheva", coordinates: [72.9497, 18.9498], label: { x: 10, y: 12 } },
  { name: "Dubai", coordinates: [55.2708, 25.2048], label: { x: -7, y: -10, anchor: "end" } },
  { name: "Singapore", coordinates: [103.8198, 1.3521] },
];

const routes = [
  { from: [72.9497, 18.9498], to: [-74.006, 40.7128] },
  { from: [72.9497, 18.9498], to: [4.4777, 51.9244] },
  { from: [72.9497, 18.9498], to: [55.2708, 25.2048] },
  { from: [72.9497, 18.9498], to: [103.8198, 1.3521] },
];

export default function GlobalLogisticsMap() {
  return (
    <section className={styles.networkSection} aria-labelledby="network-heading">
      <div className={styles.container}>
        <div className={styles.sectionHeader}>
          <div>
            <p className={styles.eyebrow}>Our global network</p>
            <h2 id="network-heading">Connecting India to the world</h2>
            <p className={styles.sectionDescription}>
              International logistics coordination across major global trade corridors.
            </p>
          </div>
          <Link className={styles.outlineButton} href="/contact">Find an office</Link>
        </div>
        <div className={styles.networkGrid}>
          <div className={styles.mapFrame}>
            <ComposableMap
              projection="geoMercator"
              projectionConfig={{ scale: 130 }}
              width={800}
              height={450}
              role="img"
              aria-label="Illustrative map of shipping corridors connecting India with the UAE, Europe, USA and Singapore"
            >
              <ZoomableGroup
                center={[20, 20]}
                zoom={1}
                minZoom={1}
                maxZoom={4}
                className="cursor-grab active:cursor-grabbing"
              >
                <Geographies geography={geoUrl}>
                  {({ geographies }) =>
                    geographies.map((geo) => (
                      <Geography
                        key={geo.rsmKey}
                        geography={geo}
                        fill="#d2e2e5"
                        stroke="#ffffff"
                        strokeWidth={0.6}
                        style={{
                          default: { outline: "none" },
                          hover: { fill: "#b8d5da", outline: "none" },
                          pressed: { outline: "none" },
                        }}
                      />
                    ))
                  }
                </Geographies>
                {routes.map((route) => (
                  <Line
                    key={route.to.join(",")}
                    from={route.from}
                    to={route.to}
                    stroke="#00758a"
                    strokeWidth={2}
                    strokeLinecap="round"
                  />
                ))}
                {ports.map((port) => (
                  <Marker key={port.name} coordinates={port.coordinates}>
                    <circle r={7} fill="#fff" />
                    <circle r={4.5} fill="#00758a" />
                    <text
                      textAnchor={port.label?.anchor ?? "start"}
                      y={port.label?.y ?? -12}
                      x={port.label?.x ?? 6}
                      fontSize={12}
                      fontWeight={600}
                      fill="#173644"
                      stroke="#e9f3f5"
                      strokeWidth={3}
                      paintOrder="stroke"
                    >
                      {port.name}
                    </text>
                  </Marker>
                ))}
              </ZoomableGroup>
            </ComposableMap>
            <p className={styles.mapHelp}>Illustrative corridors · Drag or zoom to explore</p>
          </div>
          <div className={styles.networkCopy}>
            <h3>Global freight coordination</h3>
            <p>
              Our international network supports sea, air and road transport
              as well as customs and supply chain operations.
            </p>
            <ul aria-label="Illustrative trade corridors">
              <li>India – UAE</li>
              <li>India – Europe</li>
              <li>India – USA</li>
              <li>India – Singapore</li>
            </ul>
            <Link href="/resources/flowchart" className={styles.textLink}>
              Explore logistics systems
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
