#!/usr/bin/env node
// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Rama Nararya Anuraga (SAVOSARENTEAM)
//
// Flora 3D Studio - World Edition MCP Server v2.0.0
// Zero-dependency Model Context Protocol server over stdio.
// Works with Muse, Hermes, Claude Code, Claude Desktop, and Codex:
// every client launches this same file as a local stdio subprocess.
//
// License note: this file is MIT and imports only Node.js built-ins
// (node:fs, node:path, node:crypto). It intentionally does NOT depend on
// @modelcontextprotocol/sdk, so no third-party license (the SDK v2 line
// is Apache-2.0) is pulled into the package and npm install is not
// required. See LICENSE and THIRD_PARTY_NOTICES.md.
//
// Security model:
// - stdout carries JSON-RPC only; all logging goes to stderr.
// - File writes are confined to FLORA3D_OUTPUT_DIR (default: the working
//   directory the client launched the server from). Absolute paths and
//   ".." escapes outside that root are rejected, symlinked targets are
//   refused, and existing files are never overwritten unless the caller
//   passes overwrite: true explicitly.
// - Only .glb (generate_tree_glb) and .json (export_studio_recipe)
//   outputs are allowed. Inputs are schema-checked server-side; unknown
//   species IDs and unknown argument keys are errors, never silent
//   fallbacks.
// - No network access, no shell execution, no eval.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const SERVER_INFO = { name: "flora3d-world-mcp", title: "Flora 3D Studio - World Trees", version: "2.0.0" };
const SUPPORTED_VERSIONS = ["2026-07-28", "2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
const LEGACY_FALLBACK_VERSION = "2025-06-18";
const MAX_LINE_BYTES = 1024 * 1024;
const OUTPUT_ROOT = path.resolve(process.env.FLORA3D_OUTPUT_DIR || process.cwd());

const WORLD_SPECIES = [
  {
    "id": "beringin",
    "common": "Beringin",
    "latin": "Ficus benjamina",
    "region": "Nusantara & SE Asia",
    "category": "Tropical",
    "mode": "weeping",
    "bark": "tropical",
    "leaf": "broadleaf",
    "height": 13,
    "girth": 0.72,
    "depth": 3,
    "spread": 0.84,
    "droop": 0.28,
    "gnarl": 0.45,
    "density": 1.3,
    "leafSize": 0.44,
    "baseColor": "#1b4724",
    "tipColor": "#549642",
    "buttress": true,
    "aerialRoots": true
  },
  {
    "id": "trembesi",
    "common": "Trembesi / Rain Tree",
    "latin": "Samanea saman",
    "region": "Nusantara & SE Asia",
    "category": "Tropical",
    "mode": "umbrella",
    "bark": "tropical",
    "leaf": "fern",
    "height": 14,
    "girth": 0.65,
    "depth": 3,
    "spread": 0.96,
    "droop": 0.08,
    "gnarl": 0.36,
    "density": 1.25,
    "leafSize": 0.48,
    "baseColor": "#255224",
    "tipColor": "#6ca848",
    "buttress": true
  },
  {
    "id": "jati",
    "common": "Jati / Javanese Teak",
    "latin": "Tectona grandis",
    "region": "Nusantara & SE Asia",
    "category": "Broadleaf",
    "mode": "standard",
    "bark": "oak",
    "leaf": "broadleaf",
    "height": 16,
    "girth": 0.48,
    "depth": 3,
    "spread": 0.52,
    "droop": 0.14,
    "gnarl": 0.22,
    "density": 1.05,
    "leafSize": 0.62,
    "baseColor": "#365e28",
    "tipColor": "#82ab48"
  },
  {
    "id": "kamboja",
    "common": "Kamboja / Frangipani",
    "latin": "Plumeria rubra",
    "region": "Nusantara & SE Asia",
    "category": "Tropical",
    "mode": "standard",
    "bark": "olive",
    "leaf": "blossom",
    "height": 4.8,
    "girth": 0.26,
    "depth": 3,
    "spread": 0.74,
    "droop": -0.05,
    "gnarl": 0.55,
    "density": 0.9,
    "leafSize": 0.42,
    "baseColor": "#e8d8a0",
    "tipColor": "#ffffff"
  },
  {
    "id": "flamboyan",
    "common": "Flamboyan",
    "latin": "Delonix regia",
    "region": "Nusantara & SE Asia",
    "category": "Tropical",
    "mode": "umbrella",
    "bark": "tropical",
    "leaf": "blossom",
    "height": 10.5,
    "girth": 0.45,
    "depth": 3,
    "spread": 0.92,
    "droop": 0.1,
    "gnarl": 0.35,
    "density": 1.25,
    "leafSize": 0.48,
    "baseColor": "#b82514",
    "tipColor": "#ff6b2b"
  },
  {
    "id": "kelapa",
    "common": "Kelapa / Coconut Palm",
    "latin": "Cocos nucifera",
    "region": "Nusantara & SE Asia",
    "category": "Tropical",
    "mode": "palm",
    "bark": "palm",
    "leaf": "palm",
    "height": 13.5,
    "girth": 0.24,
    "depth": 2,
    "spread": 0.65,
    "droop": 0.62,
    "gnarl": 0.58,
    "density": 1,
    "leafSize": 1.05,
    "baseColor": "#285921",
    "tipColor": "#76b03c",
    "fruits": "coconut"
  },
  {
    "id": "bambu_petung",
    "common": "Bambu Petung",
    "latin": "Dendrocalamus asper",
    "region": "Nusantara & SE Asia",
    "category": "Tropical",
    "mode": "bamboo",
    "bark": "bamboo",
    "leaf": "bamboo",
    "height": 14,
    "girth": 0.13,
    "depth": 2,
    "spread": 0.42,
    "droop": 0.42,
    "gnarl": 0.38,
    "density": 1.15,
    "leafSize": 0.46,
    "baseColor": "#2c5e24",
    "tipColor": "#7cb545"
  },
  {
    "id": "mangga",
    "common": "Pohon Mangga",
    "latin": "Mangifera indica",
    "region": "Nusantara & SE Asia",
    "category": "Tropical",
    "mode": "standard",
    "bark": "tropical",
    "leaf": "broadleaf",
    "height": 10,
    "girth": 0.46,
    "depth": 3,
    "spread": 0.72,
    "droop": 0.16,
    "gnarl": 0.32,
    "density": 1.35,
    "leafSize": 0.44,
    "baseColor": "#1e4a22",
    "tipColor": "#6aa33e"
  },
  {
    "id": "sakura",
    "common": "Sakura / Cherry Blossom",
    "latin": "Prunus serrulata",
    "region": "East Asia",
    "category": "Broadleaf",
    "mode": "standard",
    "bark": "tropical",
    "leaf": "blossom",
    "height": 7.5,
    "girth": 0.3,
    "depth": 3,
    "spread": 0.66,
    "droop": 0.14,
    "gnarl": 0.44,
    "density": 1.15,
    "leafSize": 0.44,
    "baseColor": "#c95d86",
    "tipColor": "#ffe0ec"
  },
  {
    "id": "red_maple",
    "common": "Japanese Red Maple",
    "latin": "Acer palmatum",
    "region": "East Asia",
    "category": "Broadleaf",
    "mode": "standard",
    "bark": "tropical",
    "leaf": "maple",
    "height": 6.5,
    "girth": 0.24,
    "depth": 3,
    "spread": 0.68,
    "droop": 0.18,
    "gnarl": 0.52,
    "density": 1.1,
    "leafSize": 0.42,
    "baseColor": "#6e141c",
    "tipColor": "#e03c28"
  },
  {
    "id": "ginkgo",
    "common": "Ginkgo Biloba",
    "latin": "Ginkgo biloba",
    "region": "East Asia",
    "category": "Broadleaf",
    "mode": "standard",
    "bark": "oak",
    "leaf": "broadleaf",
    "height": 12.5,
    "girth": 0.36,
    "depth": 3,
    "spread": 0.48,
    "droop": 0.04,
    "gnarl": 0.22,
    "density": 1.1,
    "leafSize": 0.4,
    "baseColor": "#b58d18",
    "tipColor": "#ffe14d"
  },
  {
    "id": "black_pine",
    "common": "Japanese Black Pine",
    "latin": "Pinus thunbergii",
    "region": "East Asia",
    "category": "Conifer",
    "mode": "standard",
    "bark": "pine",
    "leaf": "needle",
    "height": 9,
    "girth": 0.38,
    "depth": 3,
    "spread": 0.68,
    "droop": 0.12,
    "gnarl": 0.74,
    "density": 1.2,
    "leafSize": 0.46,
    "baseColor": "#1a3d27",
    "tipColor": "#417347"
  },
  {
    "id": "willow",
    "common": "Weeping Willow",
    "latin": "Salix babylonica",
    "region": "East Asia",
    "category": "Broadleaf",
    "mode": "weeping",
    "bark": "oak",
    "leaf": "vine",
    "height": 11.5,
    "girth": 0.48,
    "depth": 3,
    "spread": 0.72,
    "droop": 0.88,
    "gnarl": 0.34,
    "density": 1.35,
    "leafSize": 0.68,
    "baseColor": "#3c692c",
    "tipColor": "#98c763"
  },
  {
    "id": "wisteria",
    "common": "Wisteria Tree",
    "latin": "Wisteria floribunda",
    "region": "East Asia",
    "category": "Broadleaf",
    "mode": "weeping",
    "bark": "olive",
    "leaf": "blossom",
    "height": 5.5,
    "girth": 0.28,
    "depth": 3,
    "spread": 0.76,
    "droop": 0.75,
    "gnarl": 0.65,
    "density": 1.3,
    "leafSize": 0.5,
    "baseColor": "#6247aa",
    "tipColor": "#d2baff"
  },
  {
    "id": "english_oak",
    "common": "English Oak",
    "latin": "Quercus robur",
    "region": "Europe & Med",
    "category": "Broadleaf",
    "mode": "standard",
    "bark": "oak",
    "leaf": "broadleaf",
    "height": 12,
    "girth": 0.54,
    "depth": 3,
    "spread": 0.66,
    "droop": 0.12,
    "gnarl": 0.46,
    "density": 1.15,
    "leafSize": 0.44,
    "baseColor": "#295221",
    "tipColor": "#699e3e",
    "buttress": true
  },
  {
    "id": "silver_birch",
    "common": "Silver Birch",
    "latin": "Betula pendula",
    "region": "Europe & Med",
    "category": "Broadleaf",
    "mode": "standard",
    "bark": "birch",
    "leaf": "broadleaf",
    "height": 13,
    "girth": 0.22,
    "depth": 3,
    "spread": 0.4,
    "droop": 0.34,
    "gnarl": 0.24,
    "density": 1,
    "leafSize": 0.36,
    "baseColor": "#3a6e2b",
    "tipColor": "#8ec758"
  },
  {
    "id": "scots_pine",
    "common": "Scots Pine",
    "latin": "Pinus sylvestris",
    "region": "Europe & Med",
    "category": "Conifer",
    "mode": "conifer",
    "bark": "pine",
    "leaf": "needle",
    "height": 15,
    "girth": 0.38,
    "depth": 3,
    "spread": 0.44,
    "droop": 0.08,
    "gnarl": 0.3,
    "density": 1.15,
    "leafSize": 0.5,
    "baseColor": "#1e422b",
    "tipColor": "#487a4c"
  },
  {
    "id": "olive",
    "common": "Mediterranean Olive",
    "latin": "Olea europaea",
    "region": "Europe & Med",
    "category": "Arid",
    "mode": "standard",
    "bark": "olive",
    "leaf": "bamboo",
    "height": 6.5,
    "girth": 0.52,
    "depth": 3,
    "spread": 0.66,
    "droop": 0.14,
    "gnarl": 0.78,
    "density": 1.2,
    "leafSize": 0.34,
    "baseColor": "#4b6146",
    "tipColor": "#9ab092"
  },
  {
    "id": "italian_cypress",
    "common": "Italian Cypress",
    "latin": "Cupressus sempervirens",
    "region": "Europe & Med",
    "category": "Conifer",
    "mode": "conifer",
    "bark": "pine",
    "leaf": "needle",
    "height": 14,
    "girth": 0.24,
    "depth": 2,
    "spread": 0.18,
    "droop": -0.28,
    "gnarl": 0.06,
    "density": 1.5,
    "leafSize": 0.38,
    "baseColor": "#193823",
    "tipColor": "#3a6642"
  },
  {
    "id": "european_beech",
    "common": "European Beech",
    "latin": "Fagus sylvatica",
    "region": "Europe & Med",
    "category": "Broadleaf",
    "mode": "standard",
    "bark": "olive",
    "leaf": "broadleaf",
    "height": 14.5,
    "girth": 0.48,
    "depth": 3,
    "spread": 0.62,
    "droop": 0.1,
    "gnarl": 0.24,
    "density": 1.2,
    "leafSize": 0.44,
    "baseColor": "#69441d",
    "tipColor": "#e08b2b"
  },
  {
    "id": "norway_spruce",
    "common": "Norway Spruce",
    "latin": "Picea abies",
    "region": "Europe & Med",
    "category": "Conifer",
    "mode": "conifer",
    "bark": "pine",
    "leaf": "needle",
    "height": 17,
    "girth": 0.38,
    "depth": 3,
    "spread": 0.36,
    "droop": 0.24,
    "gnarl": 0.08,
    "density": 1.4,
    "leafSize": 0.48,
    "baseColor": "#153624",
    "tipColor": "#346644"
  },
  {
    "id": "sequoia",
    "common": "Giant Sequoia",
    "latin": "Sequoiadendron giganteum",
    "region": "Americas",
    "category": "Conifer",
    "mode": "conifer",
    "bark": "pine",
    "leaf": "needle",
    "height": 24,
    "girth": 1.25,
    "depth": 3,
    "spread": 0.32,
    "droop": 0.18,
    "gnarl": 0.08,
    "density": 1.3,
    "leafSize": 0.56,
    "baseColor": "#1a3b22",
    "tipColor": "#3f6e40",
    "buttress": true
  },
  {
    "id": "aspen",
    "common": "Quaking Aspen",
    "latin": "Populus tremuloides",
    "region": "Americas",
    "category": "Broadleaf",
    "mode": "standard",
    "bark": "birch",
    "leaf": "broadleaf",
    "height": 13.5,
    "girth": 0.22,
    "depth": 3,
    "spread": 0.38,
    "droop": 0.06,
    "gnarl": 0.16,
    "density": 1.1,
    "leafSize": 0.36,
    "baseColor": "#c79716",
    "tipColor": "#ffe852"
  },
  {
    "id": "jacaranda",
    "common": "Jacaranda",
    "latin": "Jacaranda mimosifolia",
    "region": "Americas",
    "category": "Tropical",
    "mode": "standard",
    "bark": "olive",
    "leaf": "blossom",
    "height": 9.5,
    "girth": 0.36,
    "depth": 3,
    "spread": 0.68,
    "droop": 0.14,
    "gnarl": 0.4,
    "density": 1.15,
    "leafSize": 0.44,
    "baseColor": "#4d389c",
    "tipColor": "#a68eff"
  },
  {
    "id": "monkey_puzzle",
    "common": "Monkey Puzzle",
    "latin": "Araucaria araucana",
    "region": "Americas",
    "category": "Conifer",
    "mode": "conifer",
    "bark": "pine",
    "leaf": "needle",
    "height": 15,
    "girth": 0.42,
    "depth": 2,
    "spread": 0.54,
    "droop": -0.15,
    "gnarl": 0.14,
    "density": 1.15,
    "leafSize": 0.54,
    "baseColor": "#1e4526",
    "tipColor": "#487846"
  },
  {
    "id": "kapok",
    "common": "Kapok / Ceiba",
    "latin": "Ceiba pentandra",
    "region": "Americas",
    "category": "Tropical",
    "mode": "umbrella",
    "bark": "olive",
    "leaf": "broadleaf",
    "height": 20,
    "girth": 0.95,
    "depth": 3,
    "spread": 0.85,
    "droop": 0.05,
    "gnarl": 0.25,
    "density": 1.1,
    "leafSize": 0.5,
    "baseColor": "#255427",
    "tipColor": "#66a145",
    "buttress": true
  },
  {
    "id": "joshua_tree",
    "common": "Joshua Tree",
    "latin": "Yucca brevifolia",
    "region": "Americas",
    "category": "Arid",
    "mode": "standard",
    "bark": "palm",
    "leaf": "needle",
    "height": 6.5,
    "girth": 0.28,
    "depth": 2,
    "spread": 0.52,
    "droop": -0.22,
    "gnarl": 0.68,
    "density": 0.75,
    "leafSize": 0.56,
    "baseColor": "#4c6334",
    "tipColor": "#8ba356"
  },
  {
    "id": "sugar_maple",
    "common": "Sugar Maple",
    "latin": "Acer saccharum",
    "region": "Americas",
    "category": "Broadleaf",
    "mode": "standard",
    "bark": "oak",
    "leaf": "maple",
    "height": 13.5,
    "girth": 0.46,
    "depth": 3,
    "spread": 0.62,
    "droop": 0.1,
    "gnarl": 0.26,
    "density": 1.25,
    "leafSize": 0.46,
    "baseColor": "#b53b16",
    "tipColor": "#ff9626"
  },
  {
    "id": "bald_cypress",
    "common": "Bald Cypress",
    "latin": "Taxodium distichum",
    "region": "Americas",
    "category": "Conifer",
    "mode": "conifer",
    "bark": "pine",
    "leaf": "fern",
    "height": 16,
    "girth": 0.72,
    "depth": 3,
    "spread": 0.48,
    "droop": 0.22,
    "gnarl": 0.22,
    "density": 1.15,
    "leafSize": 0.44,
    "baseColor": "#3f632c",
    "tipColor": "#88ab49",
    "buttress": true
  },
  {
    "id": "baobab",
    "common": "African Baobab",
    "latin": "Adansonia digitata",
    "region": "Africa & Middle East",
    "category": "Arid",
    "mode": "standard",
    "bark": "baobab",
    "leaf": "broadleaf",
    "height": 12.5,
    "girth": 1.45,
    "depth": 3,
    "spread": 0.78,
    "droop": -0.05,
    "gnarl": 0.52,
    "density": 0.75,
    "leafSize": 0.42,
    "baseColor": "#385c29",
    "tipColor": "#7ea349",
    "bottle": true
  },
  {
    "id": "acacia",
    "common": "Umbrella Thorn Acacia",
    "latin": "Vachellia tortilis",
    "region": "Africa & Middle East",
    "category": "Arid",
    "mode": "umbrella",
    "bark": "oak",
    "leaf": "fern",
    "height": 8.5,
    "girth": 0.34,
    "depth": 3,
    "spread": 0.96,
    "droop": -0.06,
    "gnarl": 0.48,
    "density": 1,
    "leafSize": 0.38,
    "baseColor": "#3d5926",
    "tipColor": "#8ba64b"
  },
  {
    "id": "dragon_blood",
    "common": "Dragon Blood Tree",
    "latin": "Dracaena cinnabari",
    "region": "Africa & Middle East",
    "category": "Arid",
    "mode": "umbrella",
    "bark": "baobab",
    "leaf": "needle",
    "height": 7.5,
    "girth": 0.42,
    "depth": 3,
    "spread": 0.88,
    "droop": -0.25,
    "gnarl": 0.32,
    "density": 1.25,
    "leafSize": 0.46,
    "baseColor": "#2d5738",
    "tipColor": "#699968"
  },
  {
    "id": "date_palm",
    "common": "Date Palm",
    "latin": "Phoenix dactylifera",
    "region": "Africa & Middle East",
    "category": "Arid",
    "mode": "palm",
    "bark": "palm",
    "leaf": "palm",
    "height": 12.5,
    "girth": 0.32,
    "depth": 2,
    "spread": 0.58,
    "droop": 0.52,
    "gnarl": 0.22,
    "density": 1.1,
    "leafSize": 0.95,
    "baseColor": "#3a5c32",
    "tipColor": "#7b9e62",
    "fruits": "date"
  },
  {
    "id": "tamarisk",
    "common": "Desert Tamarisk",
    "latin": "Tamarix aphylla",
    "region": "Africa & Middle East",
    "category": "Arid",
    "mode": "weeping",
    "bark": "olive",
    "leaf": "vine",
    "height": 6,
    "girth": 0.28,
    "depth": 3,
    "spread": 0.68,
    "droop": 0.52,
    "gnarl": 0.62,
    "density": 1.05,
    "leafSize": 0.44,
    "baseColor": "#4f6e52",
    "tipColor": "#d998b5"
  },
  {
    "id": "atlas_cedar",
    "common": "Atlas Cedar",
    "latin": "Cedrus atlantica",
    "region": "Africa & Middle East",
    "category": "Conifer",
    "mode": "conifer",
    "bark": "pine",
    "leaf": "needle",
    "height": 15,
    "girth": 0.5,
    "depth": 3,
    "spread": 0.58,
    "droop": 0.04,
    "gnarl": 0.18,
    "density": 1.2,
    "leafSize": 0.46,
    "baseColor": "#2a4a45",
    "tipColor": "#648f87"
  },
  {
    "id": "rainbow_eucalyptus",
    "common": "Rainbow Eucalyptus",
    "latin": "Eucalyptus deglupta",
    "region": "Oceania",
    "category": "Tropical",
    "mode": "standard",
    "bark": "rainbow",
    "leaf": "bamboo",
    "height": 18,
    "girth": 0.52,
    "depth": 3,
    "spread": 0.5,
    "droop": 0.22,
    "gnarl": 0.2,
    "density": 1.05,
    "leafSize": 0.46,
    "baseColor": "#2c5932",
    "tipColor": "#72a663"
  },
  {
    "id": "silver_fern",
    "common": "Silver Tree Fern",
    "latin": "Cyathea dealbata",
    "region": "Oceania",
    "category": "Shrub & Fern",
    "mode": "fern",
    "bark": "palm",
    "leaf": "fern",
    "height": 5.5,
    "girth": 0.24,
    "depth": 2,
    "spread": 0.78,
    "droop": 0.58,
    "gnarl": 0.18,
    "density": 1.15,
    "leafSize": 0.92,
    "baseColor": "#255422",
    "tipColor": "#98bd8a"
  },
  {
    "id": "pohutukawa",
    "common": "Pohutukawa",
    "latin": "Metrosideros excelsa",
    "region": "Oceania",
    "category": "Broadleaf",
    "mode": "standard",
    "bark": "olive",
    "leaf": "blossom",
    "height": 9,
    "girth": 0.56,
    "depth": 3,
    "spread": 0.84,
    "droop": 0.18,
    "gnarl": 0.65,
    "density": 1.2,
    "leafSize": 0.46,
    "baseColor": "#9e1924",
    "tipColor": "#ff3b4a"
  },
  {
    "id": "boab",
    "common": "Australian Boab",
    "latin": "Adansonia gregorii",
    "region": "Oceania",
    "category": "Arid",
    "mode": "standard",
    "bark": "baobab",
    "leaf": "broadleaf",
    "height": 9.5,
    "girth": 1.35,
    "depth": 3,
    "spread": 0.72,
    "droop": 0.05,
    "gnarl": 0.55,
    "density": 0.8,
    "leafSize": 0.4,
    "baseColor": "#3f632b",
    "tipColor": "#8cb352",
    "bottle": true
  },
  {
    "id": "kauri",
    "common": "Kauri Pine",
    "latin": "Agathis australis",
    "region": "Oceania",
    "category": "Conifer",
    "mode": "conifer",
    "bark": "olive",
    "leaf": "broadleaf",
    "height": 21,
    "girth": 0.92,
    "depth": 3,
    "spread": 0.52,
    "droop": 0.04,
    "gnarl": 0.16,
    "density": 1.15,
    "leafSize": 0.46,
    "baseColor": "#1f4a28",
    "tipColor": "#568a4d",
    "buttress": true
  }
];

const SPECIES_BY_ID = new Map(WORLD_SPECIES.map((s) => [s.id, s]));

// ---------------------------------------------------------------------------
// Validation helpers
// ---------------------------------------------------------------------------
class ToolError extends Error {}

function isPlainObject(v) {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function checkArgs(args, allowed, required) {
  if (!isPlainObject(args)) throw new ToolError("arguments must be an object.");
  for (const key of Object.keys(args)) {
    if (!allowed.includes(key)) {
      throw new ToolError("Unknown argument '" + key + "'. Allowed: " + allowed.join(", ") + ".");
    }
  }
  for (const key of required) {
    if (args[key] === undefined) throw new ToolError("Missing required argument '" + key + "'.");
  }
}

function checkString(v, name, maxLen) {
  if (typeof v !== "string" || v.length === 0 || v.length > (maxLen || 256)) {
    throw new ToolError(name + " must be a non-empty string of at most " + (maxLen || 256) + " characters.");
  }
  return v;
}

function checkNumber(v, name, min, max) {
  if (typeof v !== "number" || !Number.isFinite(v) || v < min || v > max) {
    throw new ToolError(name + " must be a number between " + min + " and " + max + ".");
  }
  return v;
}

function checkBool(v, name) {
  if (typeof v !== "boolean") throw new ToolError(name + " must be a boolean.");
  return v;
}

function findSpecies(speciesId) {
  checkString(speciesId, "speciesId", 64);
  const sp = SPECIES_BY_ID.get(speciesId);
  if (!sp) {
    const near = WORLD_SPECIES.map((s) => s.id)
      .filter((id) => id.includes(speciesId) || speciesId.includes(id))
      .slice(0, 5);
    throw new ToolError(
      "Unknown speciesId '" + speciesId + "'." +
      (near.length ? " Did you mean: " + near.join(", ") + "?" : "") +
      " Call list_world_trees to see all " + WORLD_SPECIES.length + " valid IDs."
    );
  }
  return sp;
}

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;
function hexToRgb(hex, fallback) {
  const h = HEX_COLOR.test(hex || "") ? hex : fallback;
  return [
    parseInt(h.slice(1, 3), 16) / 255,
    parseInt(h.slice(3, 5), 16) / 255,
    parseInt(h.slice(5, 7), 16) / 255
  ];
}

// ---------------------------------------------------------------------------
// Safe output paths: confined to OUTPUT_ROOT, extension-checked,
// symlink-refusing, no overwrite unless explicitly requested.
// ---------------------------------------------------------------------------
function resolveOutput(outputPath, extension) {
  checkString(outputPath, "outputPath", 512);
  if (outputPath.includes("\0")) throw new ToolError("outputPath must not contain NUL bytes.");
  if (path.extname(outputPath).toLowerCase() !== extension) {
    throw new ToolError("outputPath must end with '" + extension + "', got '" + outputPath + "'.");
  }
  const resolved = path.resolve(OUTPUT_ROOT, outputPath);
  const rel = path.relative(OUTPUT_ROOT, resolved);
  if (rel === "" || rel === ".." || rel.startsWith(".." + path.sep) || path.isAbsolute(rel)) {
    throw new ToolError(
      "outputPath '" + outputPath + "' escapes the allowed output directory (" + OUTPUT_ROOT + "). " +
      "Use a path inside it, or set FLORA3D_OUTPUT_DIR in the MCP client config to widen the root."
    );
  }
  return resolved;
}

function writeFileSafely(resolved, data, overwrite) {
  fs.mkdirSync(OUTPUT_ROOT, { recursive: true });
  const parent = path.dirname(resolved);
  fs.mkdirSync(parent, { recursive: true });
  // Re-check after mkdir so a symlinked parent cannot smuggle the write out.
  const realRoot = fs.realpathSync(OUTPUT_ROOT);
  const realParent = fs.realpathSync(parent);
  const relParent = path.relative(realRoot, realParent);
  if (relParent === ".." || relParent.startsWith(".." + path.sep) || path.isAbsolute(relParent)) {
    throw new ToolError("Refusing to write through a symlinked directory that leaves " + OUTPUT_ROOT + ".");
  }
  let stat = null;
  try { stat = fs.lstatSync(resolved); } catch (e) { if (e.code !== "ENOENT") throw e; }
  if (stat && stat.isSymbolicLink()) {
    throw new ToolError("Refusing to write to a symbolic link: " + resolved);
  }
  if (stat && !stat.isFile()) {
    throw new ToolError("outputPath exists and is not a regular file: " + resolved);
  }
  if (stat && !overwrite) {
    throw new ToolError(
      "File already exists: " + resolved + ". Pass overwrite: true to replace it, or choose another outputPath."
    );
  }
  // Atomic write: temp file in the same directory, then rename.
  const tmp = path.join(parent, ".flora3d-" + crypto.randomBytes(6).toString("hex") + ".tmp");
  try {
    fs.writeFileSync(tmp, data, { flag: "wx" });
    fs.renameSync(tmp, resolved);
  } catch (e) {
    try { fs.unlinkSync(tmp); } catch (ignore) { /* temp may not exist */ }
    throw e;
  }
  return resolved;
}

// ---------------------------------------------------------------------------
// Procedural glTF 2.0 binary (.GLB) tree builder. Pure Node, Y-up,
// pivot at origin, vertex colors, no textures, no Draco.
// ---------------------------------------------------------------------------
function buildProceduralTreeGLB(spec, seed) {
  let a = seed >>> 0;
  const rand = () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const pos = [], norm = [], col = [], idx = [];
  let vOff = 0;
  const addCylinder = (x0, y0, z0, x1, y1, z1, r0, r1, segs, rgb) => {
    const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0;
    const len = Math.hypot(dx, dy, dz) || 1;
    const tx = dx / len, ty = dy / len, tz = dz / len;
    let rx = Math.abs(ty) < 0.9 ? -tz : 0, ry = 0, rz = Math.abs(ty) < 0.9 ? tx : 1;
    const rl = Math.hypot(rx, ry, rz) || 1; rx /= rl; rz /= rl;
    const fx = ty * rz - tz * ry, fy = tz * rx - tx * rz, fz = tx * ry - ty * rx;
    for (let ring = 0; ring < 2; ring++) {
      const px = ring ? x1 : x0, py = ring ? y1 : y0, pz = ring ? z1 : z0, r = ring ? r1 : r0;
      for (let j = 0; j < segs; j++) {
        const th = (j / segs) * Math.PI * 2, cs = Math.cos(th), sn = Math.sin(th);
        const nx = rx * cs + fx * sn, ny = ry * cs + fy * sn, nz = rz * cs + fz * sn;
        pos.push(px + nx * r, py + ny * r, pz + nz * r);
        norm.push(nx, ny, nz);
        col.push(rgb[0], rgb[1], rgb[2]);
      }
    }
    for (let j = 0; j < segs; j++) {
      const jn = (j + 1) % segs, a0 = vOff + j, a1 = vOff + jn, b0 = vOff + segs + j, b1 = vOff + segs + jn;
      idx.push(a0, b0, a1, b0, b1, a1);
    }
    vOff += segs * 2;
  };
  const addCanopyBlob = (cx, cy, cz, rad, rgb) => {
    const lat = 5, lon = 7;
    for (let i = 0; i <= lat; i++) {
      const phi = (i / lat) * Math.PI;
      for (let j = 0; j < lon; j++) {
        const th = (j / lon) * Math.PI * 2;
        const nx = Math.sin(phi) * Math.cos(th), ny = Math.cos(phi), nz = Math.sin(phi) * Math.sin(th);
        const rr = rad * (0.85 + rand() * 0.3);
        pos.push(cx + nx * rr, cy + ny * rr * 0.75, cz + nz * rr);
        norm.push(nx, ny, nz);
        col.push(rgb[0], rgb[1], rgb[2]);
      }
    }
    for (let i = 0; i < lat; i++) for (let j = 0; j < lon; j++) {
      const jn = (j + 1) % lon, a0 = vOff + i * lon + j, a1 = vOff + i * lon + jn;
      const b0 = vOff + (i + 1) * lon + j, b1 = vOff + (i + 1) * lon + jn;
      idx.push(a0, b0, a1, b0, b1, a1);
    }
    vOff += (lat + 1) * lon;
  };

  const barkRGB = [0.32, 0.24, 0.18];
  const leaf1 = hexToRgb(spec.baseColor, "#2d6a4f");
  const leaf2 = hexToRgb(spec.tipColor, "#74c69d");
  const H = spec.height, R = spec.girth, spread = spec.spread;
  addCylinder(0, 0, 0, 0, H * 0.55, 0, R, R * 0.6, 8, barkRGB);
  addCylinder(0, H * 0.55, 0, (rand() - 0.5) * 0.6, H * 0.85, (rand() - 0.5) * 0.6, R * 0.6, R * 0.28, 7, barkRGB);
  const branches = 7;
  for (let i = 0; i < branches; i++) {
    const az = (i / branches) * Math.PI * 2 + rand() * 0.4;
    const sy = H * (0.45 + (i / branches) * 0.38);
    const bl = H * (0.32 + spread * 0.25);
    const ex = Math.cos(az) * bl, ey = sy + bl * (spec.mode === "umbrella" ? 0.25 : 0.48), ez = Math.sin(az) * bl;
    addCylinder(0, sy, 0, ex, ey, ez, R * 0.35, R * 0.12, 6, barkRGB);
    const mix = rand();
    const lrgb = [
      leaf1[0] * (1 - mix) + leaf2[0] * mix,
      leaf1[1] * (1 - mix) + leaf2[1] * mix,
      leaf1[2] * (1 - mix) + leaf2[2] * mix
    ];
    addCanopyBlob(ex, ey, ez, H * 0.18 * spread + 0.6, lrgb);
  }
  addCanopyBlob(0, H * 0.92, 0, H * 0.22 * spread + 0.7, leaf2);

  const posArr = new Float32Array(pos), normArr = new Float32Array(norm);
  const colArr = new Float32Array(col), idxArr = new Uint32Array(idx);
  let min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < posArr.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      if (posArr[i + k] < min[k]) min[k] = posArr[i + k];
      if (posArr[i + k] > max[k]) max[k] = posArr[i + k];
    }
  }
  const binBuf = Buffer.concat([
    Buffer.from(posArr.buffer), Buffer.from(normArr.buffer),
    Buffer.from(colArr.buffer), Buffer.from(idxArr.buffer)
  ]);
  const padBin = (4 - (binBuf.length % 4)) % 4;
  const paddedBin = padBin ? Buffer.concat([binBuf, Buffer.alloc(padBin)]) : binBuf;
  const pLen = posArr.byteLength, nLen = normArr.byteLength, cLen = colArr.byteLength, iLen = idxArr.byteLength;
  const gltf = {
    asset: {
      version: "2.0",
      generator: "Flora 3D Studio MCP Server v" + SERVER_INFO.version + " (MIT)",
      extras: { speciesId: spec.id, common: spec.common, latin: spec.latin, seed: seed, license: "MIT" }
    },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ name: spec.id, mesh: 0 }],
    materials: [{
      name: "FloraMat",
      pbrMetallicRoughness: { metallicFactor: 0.0, roughnessFactor: 0.85 },
      doubleSided: true
    }],
    meshes: [{
      name: spec.common,
      primitives: [{ attributes: { POSITION: 0, NORMAL: 1, COLOR_0: 2 }, indices: 3, material: 0 }]
    }],
    buffers: [{ byteLength: paddedBin.length }],
    bufferViews: [
      { buffer: 0, byteOffset: 0, byteLength: pLen, target: 34962 },
      { buffer: 0, byteOffset: pLen, byteLength: nLen, target: 34962 },
      { buffer: 0, byteOffset: pLen + nLen, byteLength: cLen, target: 34962 },
      { buffer: 0, byteOffset: pLen + nLen + cLen, byteLength: iLen, target: 34963 }
    ],
    accessors: [
      { bufferView: 0, componentType: 5126, count: posArr.length / 3, type: "VEC3", min: min, max: max },
      { bufferView: 1, componentType: 5126, count: normArr.length / 3, type: "VEC3" },
      { bufferView: 2, componentType: 5126, count: colArr.length / 3, type: "VEC3" },
      { bufferView: 3, componentType: 5125, count: idxArr.length, type: "SCALAR" }
    ]
  };
  let jsonBuf = Buffer.from(JSON.stringify(gltf), "utf8");
  const padJson = (4 - (jsonBuf.length % 4)) % 4;
  if (padJson) jsonBuf = Buffer.concat([jsonBuf, Buffer.alloc(padJson, 0x20)]);
  const totalLen = 12 + 8 + jsonBuf.length + 8 + paddedBin.length;
  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546C67, 0); header.writeUInt32LE(2, 4); header.writeUInt32LE(totalLen, 8);
  const jHead = Buffer.alloc(8);
  jHead.writeUInt32LE(jsonBuf.length, 0); jHead.writeUInt32LE(0x4E4F534A, 4);
  const bHead = Buffer.alloc(8);
  bHead.writeUInt32LE(paddedBin.length, 0); bHead.writeUInt32LE(0x004E4942, 4);
  return Buffer.concat([header, jHead, jsonBuf, bHead, paddedBin]);
}

// ---------------------------------------------------------------------------
// Tools
// ---------------------------------------------------------------------------
const RECIPE_RANGES = {
  height: [1.8, 26], girth: [0.08, 1.6], depth: [1, 4], spread: [0.15, 1],
  droop: [-0.4, 0.95], gnarl: [0, 1], density: [0.2, 1.8], leafSize: [0.15, 1.25]
};
const RECIPE_STRINGS = ["mode", "bark", "leaf"];

function validateRecipe(recipe) {
  if (!isPlainObject(recipe)) throw new ToolError("recipe must be an object.");
  const allowed = ["speciesId", "seed", "barkTint", "baseColor", "tipColor"]
    .concat(Object.keys(RECIPE_RANGES), RECIPE_STRINGS);
  checkArgs(recipe, allowed, []);
  const clean = {};
  if (recipe.speciesId !== undefined) clean.speciesId = findSpecies(recipe.speciesId).id;
  if (recipe.seed !== undefined) {
    if (!Number.isInteger(recipe.seed) || recipe.seed < 0 || recipe.seed > 4294967295) {
      throw new ToolError("recipe.seed must be an integer between 0 and 4294967295.");
    }
    clean.seed = recipe.seed;
  }
  for (const key of Object.keys(RECIPE_RANGES)) {
    if (recipe[key] !== undefined) {
      clean[key] = checkNumber(recipe[key], "recipe." + key, RECIPE_RANGES[key][0], RECIPE_RANGES[key][1]);
    }
  }
  for (const key of RECIPE_STRINGS) {
    if (recipe[key] !== undefined) clean[key] = checkString(recipe[key], "recipe." + key, 32);
  }
  for (const key of ["barkTint", "baseColor", "tipColor"]) {
    if (recipe[key] !== undefined) {
      if (!HEX_COLOR.test(recipe[key])) throw new ToolError("recipe." + key + " must be a #rrggbb hex color.");
      clean[key] = recipe[key].toLowerCase();
    }
  }
  if (Object.keys(clean).length === 0) throw new ToolError("recipe is empty; provide at least speciesId.");
  return clean;
}

const TOOLS = [
  {
    name: "list_world_trees",
    title: "List world tree species",
    description: "List the 40 Flora 3D Studio world tree species. Optionally filter by region " +
      "(e.g. 'Nusantara & SE Asia', 'Americas'), category (Tropical, Broadleaf, Conifer, Arid, Shrub & Fern), " +
      "or a free-text query matched against id, common name, and Latin name. Read-only.",
    inputSchema: {
      type: "object",
      properties: {
        region: { type: "string", description: "Substring match on region, case-insensitive." },
        category: { type: "string", description: "Substring match on category, case-insensitive." },
        query: { type: "string", description: "Substring match on id/common/Latin name, case-insensitive." },
        limit: { type: "integer", minimum: 1, maximum: 40, description: "Max species to return (default 40)." }
      },
      additionalProperties: false
    },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
  },
  {
    name: "get_tree_recipe",
    title: "Get tree recipe",
    description: "Get the full procedural recipe parameters for one species ID (e.g. 'beringin', 'baobab', 'sakura'). " +
      "Unknown IDs return an error with suggestions. Read-only.",
    inputSchema: {
      type: "object",
      properties: {
        speciesId: { type: "string", description: "Species ID from list_world_trees, e.g. 'trembesi'." }
      },
      required: ["speciesId"],
      additionalProperties: false
    },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
  },
  {
    name: "generate_tree_glb",
    title: "Generate tree .glb",
    description: "Generate a valid glTF 2.0 binary (.glb) tree mesh directly to disk, headless, for Blender/Three.js/Godot. " +
      "outputPath must end in .glb and stay inside the server output directory " +
      "(FLORA3D_OUTPUT_DIR, default the launch working directory). Existing files are kept unless overwrite is true.",
    inputSchema: {
      type: "object",
      properties: {
        speciesId: { type: "string", description: "Species ID from list_world_trees." },
        outputPath: { type: "string", description: "Relative .glb path inside the output directory, e.g. 'assets/trees/beringin.glb'." },
        seed: { type: "integer", minimum: 0, maximum: 4294967295, description: "Deterministic variation seed (default 4281)." },
        height: { type: "number", minimum: 0.5, maximum: 60, description: "Override tree height in meters." },
        overwrite: { type: "boolean", description: "Replace the file if it already exists (default false)." }
      },
      required: ["speciesId", "outputPath"],
      additionalProperties: false
    },
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: false }
  },
  {
    name: "export_studio_recipe",
    title: "Export studio recipe JSON",
    description: "Validate and save a Flora 3D Studio JSON recipe to disk. outputPath must end in .json and stay inside " +
      "the server output directory. Unknown recipe keys and out-of-range values are rejected. " +
      "Existing files are kept unless overwrite is true.",
    inputSchema: {
      type: "object",
      properties: {
        recipe: { type: "object", description: "Recipe object: speciesId, seed, height, girth, depth, spread, droop, gnarl, density, leafSize, mode, bark, leaf, barkTint, baseColor, tipColor." },
        outputPath: { type: "string", description: "Relative .json path inside the output directory, e.g. 'recipes/beringin.json'." },
        overwrite: { type: "boolean", description: "Replace the file if it already exists (default false)." }
      },
      required: ["recipe", "outputPath"],
      additionalProperties: false
    },
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: false }
  }
];

function toolResult(structured, text) {
  return {
    content: [{ type: "text", text: text || JSON.stringify(structured, null, 2) }],
    structuredContent: structured,
    isError: false
  };
}

function callTool(name, args) {
  if (name === "list_world_trees") {
    checkArgs(args, ["region", "category", "query", "limit"], []);
    let res = WORLD_SPECIES;
    if (args.region !== undefined) {
      const q = checkString(args.region, "region", 64).toLowerCase();
      res = res.filter((s) => s.region.toLowerCase().includes(q));
    }
    if (args.category !== undefined) {
      const q = checkString(args.category, "category", 64).toLowerCase();
      res = res.filter((s) => s.category.toLowerCase().includes(q));
    }
    if (args.query !== undefined) {
      const q = checkString(args.query, "query", 64).toLowerCase();
      res = res.filter((s) =>
        s.id.includes(q) || s.common.toLowerCase().includes(q) || s.latin.toLowerCase().includes(q));
    }
    let limit = 40;
    if (args.limit !== undefined) {
      if (!Number.isInteger(args.limit) || args.limit < 1 || args.limit > 40) {
        throw new ToolError("limit must be an integer between 1 and 40.");
      }
      limit = args.limit;
    }
    const species = res.slice(0, limit);
    return toolResult({ count: species.length, total: WORLD_SPECIES.length, species: species });
  }
  if (name === "get_tree_recipe") {
    checkArgs(args, ["speciesId"], ["speciesId"]);
    return toolResult(findSpecies(args.speciesId));
  }
  if (name === "generate_tree_glb") {
    checkArgs(args, ["speciesId", "outputPath", "seed", "height", "overwrite"], ["speciesId", "outputPath"]);
    const base = findSpecies(args.speciesId);
    const spec = Object.assign({}, base);
    let seed = 4281;
    if (args.seed !== undefined) {
      if (!Number.isInteger(args.seed) || args.seed < 0 || args.seed > 4294967295) {
        throw new ToolError("seed must be an integer between 0 and 4294967295.");
      }
      seed = args.seed;
    }
    if (args.height !== undefined) spec.height = checkNumber(args.height, "height", 0.5, 60);
    const overwrite = args.overwrite === undefined ? false : checkBool(args.overwrite, "overwrite");
    const out = resolveOutput(args.outputPath, ".glb");
    const glb = buildProceduralTreeGLB(spec, seed);
    writeFileSafely(out, glb, overwrite);
    const structured = {
      speciesId: spec.id, common: spec.common, latin: spec.latin,
      seed: seed, height: spec.height, bytes: glb.length,
      outputPath: out, format: "glTF 2.0 binary (.glb)", license: "MIT"
    };
    return toolResult(structured,
      "Generated " + spec.common + " (" + spec.latin + "), seed " + seed + ", " +
      glb.length + " bytes -> " + out);
  }
  if (name === "export_studio_recipe") {
    checkArgs(args, ["recipe", "outputPath", "overwrite"], ["recipe", "outputPath"]);
    const clean = validateRecipe(args.recipe);
    const overwrite = args.overwrite === undefined ? false : checkBool(args.overwrite, "overwrite");
    const out = resolveOutput(args.outputPath, ".json");
    const body = JSON.stringify(clean, null, 2) + "\n";
    writeFileSafely(out, body, overwrite);
    return toolResult({ outputPath: out, bytes: Buffer.byteLength(body), recipe: clean },
      "Saved validated recipe (" + Buffer.byteLength(body) + " bytes) -> " + out);
  }
  throw new ToolError("Unknown tool '" + name + "'. Available: " + TOOLS.map((t) => t.name).join(", ") + ".");
}

// ---------------------------------------------------------------------------
// JSON-RPC 2.0 over stdio (newline-delimited).
// Dual-era: legacy initialize handshake (2024-11-05 .. 2025-11-25) and
// stateless server/discover + per-request _meta version (2026-07-28).
// ---------------------------------------------------------------------------
const INSTRUCTIONS =
  "Flora 3D Studio generates procedural 3D trees from 40 world species. " +
  "Call list_world_trees first to get valid species IDs, get_tree_recipe for parameters, " +
  "then generate_tree_glb with a relative .glb outputPath inside the output directory (" + OUTPUT_ROOT + "). " +
  "Files are never overwritten unless overwrite: true is passed.";

function send(obj) {
  process.stdout.write(JSON.stringify(obj) + "\n");
}
function sendResult(id, result) { send({ jsonrpc: "2.0", id: id, result: result }); }
function sendError(id, code, message, data) {
  const error = { code: code, message: message };
  if (data !== undefined) error.data = data;
  send({ jsonrpc: "2.0", id: id, error: error });
}

function handleMessage(msg) {
  if (!isPlainObject(msg) || msg.jsonrpc !== "2.0" || typeof msg.method !== "string") {
    if (isPlainObject(msg) && msg.id !== undefined) {
      sendError(msg.id, -32600, "Invalid Request: expected JSON-RPC 2.0 with a method.");
    }
    return;
  }
  const isNotification = msg.id === undefined || msg.id === null;
  const id = msg.id;
  const params = isPlainObject(msg.params) ? msg.params : {};
  const meta = isPlainObject(params._meta) ? params._meta : {};
  const requestedVersion = meta["io.modelcontextprotocol/protocolVersion"];
  const isModern = requestedVersion === "2026-07-28";

  if (requestedVersion !== undefined && !SUPPORTED_VERSIONS.includes(requestedVersion)) {
    if (!isNotification) {
      sendError(id, -32022, "Unsupported protocol version: " + requestedVersion,
        { supportedVersions: SUPPORTED_VERSIONS });
    }
    return;
  }

  try {
    switch (msg.method) {
      case "server/discover":
        if (!isNotification) {
          sendResult(id, {
            resultType: "complete",
            supportedVersions: SUPPORTED_VERSIONS,
            capabilities: { tools: { listChanged: false } },
            instructions: INSTRUCTIONS,
            _meta: { "io.modelcontextprotocol/serverInfo": SERVER_INFO },
            ttlMs: 3600000,
            cacheScope: "public"
          });
        }
        return;
      case "initialize": {
        if (isNotification) return;
        const clientVersion = params.protocolVersion;
        const negotiated = SUPPORTED_VERSIONS.includes(clientVersion) && clientVersion !== "2026-07-28"
          ? clientVersion
          : LEGACY_FALLBACK_VERSION;
        sendResult(id, {
          protocolVersion: negotiated,
          capabilities: { tools: { listChanged: false } },
          serverInfo: SERVER_INFO,
          instructions: INSTRUCTIONS
        });
        return;
      }
      case "ping":
        if (!isNotification) sendResult(id, isModern ? { resultType: "complete" } : {});
        return;
      case "tools/list": {
        if (isNotification) return;
        const result = { tools: TOOLS };
        if (isModern) { result.resultType = "complete"; result.ttlMs = 3600000; result.cacheScope = "public"; }
        sendResult(id, result);
        return;
      }
      case "tools/call": {
        if (isNotification) return;
        const name = params.name;
        const args = params.arguments === undefined ? {} : params.arguments;
        if (typeof name !== "string") {
          sendError(id, -32602, "Invalid params: tools/call requires a string 'name'.");
          return;
        }
        let result;
        try {
          result = callTool(name, args);
        } catch (e) {
          // Tool execution errors are results with isError, so the model
          // can read the message and correct its next call.
          result = {
            content: [{ type: "text", text: "Error: " + (e && e.message ? e.message : String(e)) }],
            isError: true
          };
        }
        if (isModern) result.resultType = "complete";
        sendResult(id, result);
        return;
      }
      default:
        if (!isNotification) sendError(id, -32601, "Method not found: " + msg.method);
        return;
    }
  } catch (e) {
    if (!isNotification) {
      sendError(id, -32603, "Internal error: " + (e && e.message ? e.message : String(e)));
    }
  }
}

let buffer = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => {
  buffer += chunk;
  if (Buffer.byteLength(buffer, "utf8") > MAX_LINE_BYTES && !buffer.includes("\n")) {
    console.error("flora3d-world-mcp: dropping oversized message (>1 MiB without newline).");
    buffer = "";
    return;
  }
  let nl;
  while ((nl = buffer.indexOf("\n")) >= 0) {
    const line = buffer.slice(0, nl).trim();
    buffer = buffer.slice(nl + 1);
    if (!line) continue;
    let msg;
    try {
      msg = JSON.parse(line);
    } catch (e) {
      sendError(null, -32700, "Parse error: line is not valid JSON.");
      continue;
    }
    // Legacy 2025-03-26 clients may batch; answer each message in order.
    if (Array.isArray(msg)) {
      for (const item of msg) handleMessage(item);
    } else {
      handleMessage(msg);
    }
  }
});
process.stdin.on("end", () => process.exit(0));
console.error("flora3d-world-mcp v" + SERVER_INFO.version + " (MIT, zero-dependency) on stdio; output root: " + OUTPUT_ROOT);
