export function locationLabel(value,fallback='Selected map location'){
 const label=String(value??'').trim();
 return !label || /^(?:pinned(?: location)?\s*[:(]?\s*|lat(?:itude)?\s*[:=]?\s*)?[-+]?\d+(?:\.\d+)?\s*[,/]\s*(?:lng|longitude)?\s*[:=]?\s*[-+]?\d+(?:\.\d+)?\s*\)?$/i.test(label)?fallback:label;
}
