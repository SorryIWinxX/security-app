-- Adapts the Markdown report to the LaTeX template.
local special = {
  ['\\'] = '\\textbackslash{}', ['{'] = '\\{', ['}'] = '\\}', ['$'] = '\\$', ['&'] = '\\&',
  ['#'] = '\\#', ['%'] = '\\%', ['_'] = '\\_', ['^'] = '\\textasciicircum{}', ['~'] = '\\textasciitilde{}',
  ["'"] = '\\textquotesingle{}', ['"'] = '\\textquotedbl{}', ['-'] = '-{}',
}

-- Inline code has no spaces to break at, so long paths would run off the page.
function Code(el)
  local text = el.text:gsub('[%z\1-\127]', function(c)
    return (special[c] or c) .. (c:match('[/%._:%-=,]') and '\\allowbreak{}' or '')
  end)
  return pandoc.RawInline('latex', '\\code{' .. text .. '}')
end

function CodeBlock(el)
  return pandoc.RawBlock('latex', '\\begin{CodeBlock}\n' .. el.text .. '\n\\end{CodeBlock}')
end

function HorizontalRule() return {} end

local colors = { ['Crítica'] = 'critical', ['Alta'] = 'high', ['Media'] = 'medium' }
function Table(el)
  return el:walk({ Str = function(s)
    local color = colors[s.text]
    if color then return pandoc.RawInline('latex', '\\textcolor{' .. color .. '}{\\textbf{' .. s.text .. '}}') end
  end })
end

function Header(el)
  local title = pandoc.utils.stringify(el)
  if el.level == 1 and title:match('^[12]%.') then return {} end -- the template writes the title
  el.level = el.level - 1
  -- The executive summary and the findings start on their own page.
  local title = pandoc.utils.stringify(el)
  if el.level == 1 and title:match('^[12]%.') then return { pandoc.RawBlock('latex', '\\clearpage'), el } end
  return el
end
