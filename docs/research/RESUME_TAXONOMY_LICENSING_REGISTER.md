# Resume Taxonomy Licensing Register

**Research date:** 2026-12-02  
**Purpose:** Record ESCO and O*NET version/licence facts for HireAsian Resume Intelligence V2.  
**Disclaimer:** This is an engineering research summary, **not legal advice**. No legal guarantees. Human legal review recommended before redistributing packaged taxonomy snapshots in a commercial product.

**Primary sources consulted (live fetch / official pages):**

- https://esco.ec.europa.eu/en/use-esco/download  
- https://esco.ec.europa.eu/en/about-esco/faq  
- https://esco.ec.europa.eu/en/news/esco-v121-live  
- https://www.onetcenter.org/database.html  
- https://www.onetcenter.org/license_db.html  
- https://www.onetcenter.org/license_agreements.html  

**Not done in this step:** downloading datasets into the repository or application.

---

## 1. ESCO

| Item | Finding |
| --- | --- |
| **Publisher** | European Commission |
| **Current minor version (as of research)** | **ESCO v1.2.1** announced live 22 Dec 2025 (quality/translation improvements; no major new content) |
| **Latest major** | **ESCO v1.2.0** (May 2024) — substantial content updates |
| **Pin recommendation for V2** | Prefer **v1.2.1** classification snapshot when import begins; record exact package filters + download date |
| **Languages** | 28 ESCO languages (download filterable); language-independent packages available |
| **Formats** | CSV, ODS, RDF, TTL, XML, JSON-LD; delta CSV between versions |
| **Content modules** | Occupations, skills/competences/knowledge, qualifications, ISCO hierarchy, occupation–skill relations |
| **Reuse basis (FAQ)** | Commission Decision 2011/833/EU on reuse of Commission documents: download, use, reproduce, reuse for **any purpose** free of charge; may link/map to other taxonomies |
| **Attribution required** | Yes. Services/tools: *“This service uses the ESCO classification of the European Commission.”* Documents/reports: analogous “publication uses…” statement |
| **Modifications** | Allowed; **must be clearly indicated** as modified/adapted. Preferred terms should not be silently altered without marking adaptation |
| **API vs dataset** | Web/Local API exists; **V2 default = offline snapshot**, not runtime API dependency. Local API zip is a software delivery — do not confuse its packaging with classification reuse terms |
| **Website ≠ dataset** | Portal marketing/docs may have separate site terms; this register covers **downloadable classification** reuse as stated in FAQ |
| **Third-party / underlying** | Occupations align with **ISCO-08** as supporting module — retain ISCO attribution where required by packaging docs; flag for legal review if redistributing ISCO labels at scale |
| **Commercial use** | FAQ states reuse for any purpose free of charge (includes commercial tools) — **confirm with counsel** for product packaging |
| **Legal uncertainty** | Exact CC label vs Commission Decision framing; ISCO redistribution nuances; sign-language / national extensions |

Secondary indexes (e.g. Dublin Core MSI) describe ESCO under **CC BY 4.0**; HireAsian should still cite the **Commission FAQ acknowledgement text** as the operational attribution for services.

---

## 2. O*NET

| Item | Finding |
| --- | --- |
| **Publisher** | U.S. Department of Labor / ETA; National Center for O*NET Development |
| **Current database (as of research)** | **O\*NET 31.0 Database** |
| **Licence (downloadable DB)** | **Creative Commons Attribution 4.0 International (CC BY 4.0)** per https://www.onetcenter.org/license_db.html |
| **Commercial use** | CC BY 4.0 permits sharing and adaptation, including commercial, with attribution |
| **Modification** | Permitted; must indicate changes; recommend publishing change list |
| **Attribution** | Credit “O\*NET 31.0 Database” and USDOL/ETA; link to CC BY 4.0; mark modifications; include version number in credit |
| **Trademark** | **O\*NET®** is a trademark of USDOL/ETA — use as adjective (“O\*NET data”), not noun/possessive/plural; display ® appropriately in formal attribution |
| **Licence scope exceptions** | CC BY page applies to downloadable files on Database / Archive / Spanish Language Resources pages — **not** automatically all website content or Career Exploration Tools (separate licences) |
| **Web Services** | Separate data licence page; may include **third-party content exceptions** — do **not** treat Web Services licence as identical to Database Content License |
| **Developer registration** | Optional registration requested for product developers |
| **Global limitation** | O\*NET-SOC describes **U.S. economy** occupations; skill/task ratings are U.S.-survey based. Useful as complementary structure, **not** as ground truth for PK/GCC/SEA markets |

---

## 3. Decision table

| Source | Dataset / version | Licence (operational) | Commercial? | Modification? | Attribution? | Third-party exceptions | Download / redistrib. notes | Implementation recommendation | Legal uncertainty |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| ESCO | Pin **v1.2.1** (fallback 1.2.0) | Commission Decision 2011/833/EU reuse + required acknowledgement; often described as CC BY 4.0 compatible | Stated free any purpose — **verify** | Yes, mark adapted | Required service string | ISCO supporting module; site content ≠ DB | Email download gate; keep snapshot private or redistribute only with attribution + adaptation notice | **Primary** multilingual occupations/skills; local pack; no runtime API | Confirm packaging for SaaS; ISCO |
| O\*NET | **31.0** | **CC BY 4.0** (Database Content License) | Yes under CC BY | Yes, disclose changes | Credit + licence link + version + trademark rules | Career tools / some web / WS third-party | Download ZIP/SQL/RDF; optional developer registration | **Complementary** tasks, DWAs, transferable/essential skills; local pack | US-centric validity; don’t use non-DB site content under DB licence |
| HireAsian native | `ha_*` pack | HireAsian proprietary reference | Yes | N/A | Internal | None | Ship in-repo | Unmapped/emerging skills; corridor slang | Keep distinct from ESCO/O\*NET IDs |

---

## 4. Taxonomy strategy recommendation

**Option C — Hybrid (recommended)**

| Layer | Role |
| --- | --- |
| HireAsian `ha_skill_*` / `ha_occ_*` | Stable product IDs |
| ESCO | Primary multilingual skills & occupations; ISCO bridge |
| O\*NET | Complementary occupational detail, tasks, transferable skill frames |
| Unmapped native | First-class; never force-fit |

**Reject Option A (ESCO only):** weaker US tech tooling vocabulary & task detail.  
**Reject Option B (O\*NET only):** weak multilingual & non-US labour-market fit for HireAsian corridors.

**Market honesty:** ESCO≠GCC labour law; O\*NET≠Pakistan/UAE job structures. Hybrid + native fills gaps without claiming completeness for PK, AE, SA, QA, SG, MY, IN, PH, EU, or remote worldwide.

---

## 5. Attribution strings (draft for product/docs)

**ESCO (services):**  
`This service uses the ESCO classification of the European Commission.`

**O\*NET (when O\*NET-derived labels/relations shown or shipped):**  
`Includes information from the O*NET 31.0 Database by the U.S. Department of Labor, Employment and Training Administration (USDOL/ETA). Used under the CC BY 4.0 license. O*NET® is a trademark of USDOL/ETA. HireAsian has mapped/adapted portions of this information; USDOL/ETA has not approved, endorsed, or tested these modifications.`

Store licence URLs alongside taxonomy pack metadata.

---

## 6. Import & update policy (design)

1. Download offline packages only after human approval (Step 3+).  
2. Pin versions in `taxonomy_pack_version`.  
3. Validate checksums; generate diff vs previous pack (ESCO delta CSV + O\*NET release notes).  
4. Handle deprecate / rename / merge / split via mapping table + snapshot pins.  
5. Rollback = previous pack + recompute snapshots.  
6. **Default:** no runtime external taxonomy API.

---

## 7. Open legal/product questions (blockers for redistribution)

1. Counsel confirmation of ESCO SaaS packaging + ISCO label redistribution.  
2. Whether to ship full multilingual ESCO in-repo vs download-at-build.  
3. Whether O\*NET Spanish resources are in scope.  
4. Attribution placement (About, docs, API `meta.attribution`).
