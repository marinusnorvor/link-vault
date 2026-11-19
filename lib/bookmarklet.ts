// The "Save to Link Vault" bookmarklet: a bookmark whose address is a small script. Clicked on any
// web page, it opens this app in a new tab at `/?add=<page address>&title=<page title>`, which shows
// the Add link dialog pre-filled (checked on the server in lib/items/prefill.ts). It sends nothing
// anywhere else and reads only the page's address and title.
// "noopener" keeps the visited page from controlling the Link Vault tab.
export function bookmarkletCode(appOrigin: string): string {
  const origin = JSON.stringify(new URL(appOrigin).origin)
  return `javascript:(()=>{const u=location.href;if(!/^https?:/i.test(u)){alert("Link Vault can only save web pages.");return}window.open(${origin}+"/?add="+encodeURIComponent(u)+"&title="+encodeURIComponent(document.title.slice(0,500)),"_blank","noopener")})()`
}
