// api/v1/handler_frontend.go

package api

import (
	"bytes"
	"io/fs"
	"mime"
	"net/http"
	pathpkg "path"
	"regexp"
	"strconv"
	"strings"

	"github.com/gin-gonic/gin"

	"smegg.me/qr2g.it/common/config"
)

var nuxtTurnstileSiteKeyPattern = regexp.MustCompile(`turnstileSiteKey:"[^"]*"`)

// servePage answers with a generated page, carrying this server's Turnstile key.
func (s *Server) servePage(c *gin.Context, status int, name string) bool {
	page, err := fs.ReadFile(s.Site, name)
	if err != nil {
		return false
	}
	key := []byte("turnstileSiteKey:" + strconv.Quote(config.Get().Turnstile.SiteKey))
	page = nuxtTurnstileSiteKeyPattern.ReplaceAllLiteral(page, key)
	c.Header("Cache-Control", "no-cache")
	c.Data(status, "text/html; charset=utf-8", page)
	c.Abort()
	return true
}

// serveFrontendFile answers with a file of the site. A page's file is not one:
// servePage has its one address, and its name may be somebody's slug.
func (s *Server) serveFrontendFile(c *gin.Context, requestPath string) bool {
	if c.Request.Method != http.MethodGet && c.Request.Method != http.MethodHead {
		return false
	}
	name := pathpkg.Clean(strings.TrimPrefix(requestPath, "/"))
	if !fs.ValidPath(name) || pathpkg.Ext(name) == ".html" {
		return false
	}
	info, err := fs.Stat(s.Site, name)
	if err != nil || info.IsDir() {
		return false
	}
	b, err := fs.ReadFile(s.Site, name)
	if err != nil {
		return false
	}

	if ct := mime.TypeByExtension(pathpkg.Ext(name)); ct != "" {
		c.Header("Content-Type", ct)
	}
	if strings.HasPrefix(name, "_nuxt/") {
		c.Header("Cache-Control", "public, max-age=31536000, immutable")
	} else {
		c.Header("Cache-Control", "no-cache")
	}

	http.ServeContent(c.Writer, c.Request, name, info.ModTime(), bytes.NewReader(b))
	c.Abort()
	return true
}
