module.exports = (cfg) => {
  cfg.addPassthroughCopy("src/css");
  cfg.addPassthroughCopy("src/js");
  // Only web-ready images go online: raw photos and PSDs stay out of the site
  cfg.addPassthroughCopy("src/img/*.svg");
  cfg.addPassthroughCopy("src/img/shop");
  cfg.addPassthroughCopy({ "src/favicon.ico": "favicon.ico", "src/apple-touch-icon.png": "apple-touch-icon.png" });
  return {
    dir: { input: "src", output: "_site" },
    templateFormats: ["liquid", "html", "md"],
    htmlTemplateEngine: "liquid",
  };
};
