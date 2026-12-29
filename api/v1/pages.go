// api/v1/pages.go

package api

import (
	"encoding/xml"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
)

// sitePages are the addresses of the generated pages (web/nuxt.config.ts).
var sitePages = []string{"/", "/docs"}

// missingPage is generated for addresses with no page or no working link.
const missingPage = "404.html"

// pageFile is where the build writes a page.
func pageFile(page string) string {
	if page == "/" {
		return "index.html"
	}
	return strings.TrimPrefix(page, "/") + ".html"
}

func acceptsHTML(c *gin.Context) bool {
	return strings.Contains(c.GetHeader("Accept"), "text/html")
}

// handlePage serves a generated page at its own address.
func (s *Server) handlePage(c *gin.Context) {
	page := c.Request.URL.Path
	if s.servePage(c, http.StatusOK, pageFile(page)) {
		return
	}
	if page == "/" {
		c.JSON(http.StatusOK, gin.H{"service": "qr2g.it", "docs": s.publicBaseURL + "/guide.md"})
		return
	}
	c.AbortWithStatus(http.StatusNotFound)
}

// handleSiteFile serves a static document by its own route.
func (s *Server) handleSiteFile(c *gin.Context) {
	if !s.serveFrontendFile(c, c.Request.URL.Path) {
		c.AbortWithStatus(http.StatusNotFound)
	}
}

func (s *Server) handleRobots(c *gin.Context) {
	c.Header("Content-Type", "text/plain; charset=utf-8")
	c.String(http.StatusOK, "User-agent: *\nDisallow: /api/\nAllow: /api/v1/links/*/asset\n\nSitemap: %s/sitemap.xml\n", s.publicBaseURL)
}

type sitemapURL struct {
	Loc     string `xml:"loc"`
	LastMod string `xml:"lastmod,omitempty"`
}

type sitemap struct {
	XMLName xml.Name     `xml:"urlset"`
	XMLNS   string       `xml:"xmlns,attr"`
	URLs    []sitemapURL `xml:"url"`
}

// handleSitemap lists the site pages; nothing else is published.
func (s *Server) handleSitemap(c *gin.Context) {
	out := sitemap{XMLNS: "http://www.sitemaps.org/schemas/sitemap/0.9"}
	for _, p := range sitePages {
		out.URLs = append(out.URLs, sitemapURL{Loc: s.publicBaseURL + p})
	}
	body, err := xml.Marshal(out)
	if err != nil {
		respond(c, err)
		return
	}
	c.Header("Cache-Control", "public, max-age=3600")
	c.Data(http.StatusOK, "application/xml; charset=utf-8", append([]byte(xml.Header), body...))
}

func (s *Server) handleFavicon(c *gin.Context) {
	if s.serveFrontendFile(c, "/favicon.svg") {
		return
	}
	c.AbortWithStatus(http.StatusNotFound)
}
