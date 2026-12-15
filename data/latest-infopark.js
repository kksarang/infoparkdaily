/* Hand-picked job lists for the reel / DM pages. Each page picks its list with <body data-latest-page="<key>">.
   latest → /infopark-jobs/latest/   hr → /infopark-jobs/hr/
   For a new reel, replace the ids and the date of that list. Ids show in this order.
   combined: true → the picks first, then every other recent Infopark job in the same list. */
window.IPD_PICK_LISTS = {
  "latest": {
    "updated": "2026-12-15",
    "title": "Latest Infopark Jobs",
    "combined": true,
    "combinedTitle": "Latest Infopark jobs",
    "combinedNote": "Top picks first (DevOps, cyber security, AI), then every recent Infopark job",
    "listTitle": "Top Infopark picks",
    "tabLabel": "Top picks",
    "nextLabel": "top picks",
    "noteLabel": "hand-picked from the Infopark portal",
    "ids": [
      "ipv-saints-masters-devops-intern-dec26",
      "ipv-saints-masters-security-engineer-trainee-dec26",
      "ipv-idatalytics-pvt-ltd-applied-ai-engineer-fresher-dec26",
      "ipv-mozilor-technologies-pvt-ltd-ai-search-agentic-growth-specialist-dec26",
      "ipv-empress-infotech-software-engineer-dec26",
      "ipv-scasys-software-solutions-uiux-developer-fresher-dec26",
      "ipv-lucidplus-business-development-associate-trainee-dec26",
      "ipv-codedesign-technologies-creative-digital-marketer-dec26",
      "ipv-dee-and-lee-services-business-development-social-media-intern-dec26",
      "ipv-millennium-infologic-3d-designer-dec26",
      "ipv-ynot-infosolutions-graphic-designer-trainee-dec26"
    ]
  },
  "hr": {
    "updated": "2026-12-15",
    "title": "Latest HR Jobs at Infopark",
    "listTitle": "HR openings at Infopark",
    "tabLabel": "HR jobs",
    "nextLabel": "HR openings",
    "noteLabel": "HR openings, hand-picked by InfoparkDaily",
    "ids": [
      "pixdynamics-walkin-hr-kochi-19dec26",
      "ipv-thomsun-infocare-llp-hr-intern-payroll-dec26",
      "ipv-orestes-technologies-pvt-ltd-hr-intern-dec26",
      "ipv-digiora-technologies-pvt-ltd-hr-intern-14090"
    ]
  }
};
(function () {
  var key = (document.body && document.body.getAttribute("data-latest-page")) || "latest";
  window.IPD_LATEST_INFOPARK = window.IPD_PICK_LISTS[key] || window.IPD_PICK_LISTS.latest;
})();
