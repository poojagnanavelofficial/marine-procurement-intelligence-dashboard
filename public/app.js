import {orders,vendors,ports,snapshot,daysBetween,cost,margin,state,summarize,quotesFor} from "./orders.js";

const $=id=>document.getElementById(id);
const formNumber=new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0});
const dateFormat=new Intl.DateTimeFormat("en-IN",{day:"numeric",month:"short",timeZone:"UTC"});
const money=value=>formNumber.format(value);
const short=value=>dateFormat.format(new Date(value+"T00:00:00Z"));
const fraction=value=>value===null?"—":Math.round(value*100)+"%";
const names={late:"Projected miss",tight:"Tight window",clear:"On track",received:"Received"};
const orderOf={late:0,tight:1,clear:2,received:3};
let rows=[];
let selected="PO-1048";
let delay=0;
let expanded=false;
const initialLimit=5;

function el(tag,text,style){
    const node=document.createElement(tag);
    if(text!==undefined)node.textContent=text;
    if(style)node.className=style;
    return node;
}
function badge(status,text=names[status]){
    return el("span",text,"badge "+status);
}
function noData(text){
    return el("p",text,"empty");
}

function selectOptions(id,label,values){
    $(id).replaceChildren(new Option(label,"all"),...values.map(value=>new Option(value,value)));
}
selectOptions("port","All ports",ports);
selectOptions("category","All categories",[...new Set(orders.map(order=>order.category))].sort());

function draw(){
    const port=$("port").value;
    const category=$("category").value;
    const filter=$("orderState").value;
    rows=orders.filter(order=>(port==="all"||order.port===port)&&(category==="all"||order.category===category)&&
        (filter==="all"||(filter==="open"?order.received===null:filter===state(order))))
        .sort((a,b)=>orderOf[state(a)]-orderOf[state(b)]||a.due.localeCompare(b.due));
    if(!rows.slice(0,initialLimit).some(row=>row.id===selected)){selected=rows[0]?.id;delay=0;}
    $("export").disabled=!rows.length;
    expanded=false;
    drawMetrics();drawRows();drawDetail();drawSuppliers();
}

function drawMetrics(){
    const summary=summarize(rows);
    const tiles=[
        [money(summary.spend),"Order value","Parts and freight"],
        [String(summary.open),"Open orders","Awaiting receipt"],
        [String(summary.late),"Projected misses",`${summary.tight} more with tight windows`],
        [fraction(summary.otif),"On time and in full",`${summary.onTime} of ${summary.received} received orders`]
    ];
    $("metrics").replaceChildren(...tiles.map(([value,label,note],i)=>{
        const card=el("div",undefined,"metric"+(i===2?" critical":""));
        card.append(el("span",label),el("strong",value),el("small",note));
        return card;
    }));
}

function drawRows(){
    const body=$("orderRows");
    const shown=expanded?rows.length:Math.min(initialLimit,rows.length);
    $("filterInfo").textContent=`Showing ${shown} of ${rows.length} matching orders`;
    const more=$("moreOrders");
    more.hidden=rows.length<=initialLimit;
    more.setAttribute("aria-expanded",String(expanded));
    more.textContent=expanded?"Show five orders":`Show ${rows.length-initialLimit} more orders`;
    if(!rows.length){
        const row=el("tr"),cell=el("td","No orders match these filters.","empty");
        cell.colSpan=4;
        row.append(cell);body.replaceChildren(row);
        return;
    }
    body.replaceChildren(...(expanded?rows:rows.slice(0,initialLimit)).map(order=>{
        const tr=el("tr");
        const td=el("td");
        const button=el("button",undefined,"open-order");
        button.type="button";
        button.dataset.order=order.id;
        button.setAttribute("aria-pressed",String(order.id===selected));
        button.append(el("span",order.id,"po"),el("strong",order.part));
        button.addEventListener("click",()=>{
            if(selected!==order.id)delay=0;
            selected=order.id;
            body.querySelectorAll("button").forEach(control=>control.setAttribute("aria-pressed",String(control===button)));
            drawDetail();
            if(matchMedia("(max-width: 800px)").matches)$("detailTitle").focus();
        });
        td.append(button);
        const end=el("td");
        end.append(badge(state(order)));
        tr.append(td,el("td",order.port),el("td",short(order.due)),end);
        return tr;
    }));
}

function slackLabel(value){
    return value===0?"At cutoff":value<0?`${-value}d late`:`${value}d early`;
}
function timeline(order){
    const panel=el("div",undefined,"schedule");
    const start=[snapshot,order.arrival,order.due].sort()[0];
    const end=[snapshot,order.arrival,order.due].sort().at(-1);
    const scale=Math.max(daysBetween(start,end),1);
    const track=el("div",undefined,"time-track");
    for(const [label,when,style] of [["Snapshot",snapshot,"now"],["Cutoff",order.due,"cut"],["ETA",order.arrival,"eta"]]){
        const mark=el("i",undefined,"time-marker "+style);
        mark.title=label+": "+short(when);
        mark.style.left=(daysBetween(start,when)/scale*92+4)+"%";
        track.append(mark);
    }
    track.setAttribute("aria-hidden","true");
    const labels=el("div",undefined,"schedule-key");
    for(const [label,when,style] of [["Snapshot",snapshot,"now"],["Cutoff",order.due,"cut"],["ETA",order.arrival,"eta"]]){
        const item=el("span");item.append(el("i",undefined,style),el("span",label+" "+short(when)));labels.append(item);
    }
    panel.append(track,labels);
    return panel;
}

function drawDetail(){
    const area=$("detailBody");
    const order=rows.find(item=>item.id===selected);
    if(!order){area.replaceChildren(el("h3","Order details"),noData("Widen the filters to inspect an order."));$("detail").removeAttribute("aria-labelledby");return;}
    $("detail").setAttribute("aria-labelledby","detailTitle");
    const title=el("h3",order.part);title.id="detailTitle";title.tabIndex=-1;
    const head=el("div",undefined,"detail-head");
    const text=el("div");
    text.append(el("p",order.id+" · "+order.category.toUpperCase(),"eyebrow"),title);
    head.append(text,badge(state(order)));
    area.replaceChildren(head,el("p",order.vessel+" · "+order.port+" · "+order.qty+" units","detail-context"));
    if(order.received!==null){
        const ok=margin(order)>=0&&order.received>=order.qty;
        const receipt=el("div",undefined,"receipt");
        receipt.append(el("strong",ok?"Met both OTIF conditions":"Missed at least one OTIF condition"),
            el("p",`${order.received} of ${order.qty} units received ${short(order.arrival)}. Cutoff ${short(order.due)}.`),
            el("p",vendors[order.vendor]+" · "+money(cost(order,order.qty))));
        area.append(receipt);
        return;
    }
    area.append(timeline(order));
    const header=el("div",undefined,"quote-head");
    header.append(el("h4","What if delivery slips?"));
    const label=el("label","Delay scenario ");
    label.htmlFor="delay";
    const value=el("strong");value.id="delayValue";label.append(value);
    header.append(label);
    const slider=el("input");slider.type="range";slider.min="0";slider.max="5";slider.step="1";slider.id="delay";slider.value=delay;
    slider.addEventListener("input",()=>{delay=Number(slider.value);drawQuotes(order);});
    const quoteArea=el("div");quoteArea.id="quotes";
    const breakdown=el("details",undefined,"quote-breakdown");
    breakdown.append(el("summary","Compare all supplier quotes"),el("div",undefined,"quote-table"));
    area.append(quoteArea,header,slider,breakdown);
    drawQuotes(order);
}

function drawQuotes(order){
    $("delayValue").textContent="+"+delay+"d";
    const quotes=quotesFor(order,delay);
    const feasible=quotes.find(quote=>quote.slack>=0);
    const container=$("quotes");
    const baseline=quotes.find(quote=>quote.baseline);
    const summary=el("p",undefined,"quote-finding");
    if(feasible){
        const diff=feasible.total-baseline.total;
        const variance=diff===0?"same cost as the current order":money(Math.abs(diff))+(diff>0?" above":" below")+" the current order";
        summary.append(el("span","Lowest-cost on-time quote"),el("strong",vendors[feasible.vendor]+" · "+money(feasible.total)),
            el("small",`${slackLabel(feasible.slack)} · ${variance}`));
    }else summary.textContent="None of the listed quotes meets the cutoff under this delay scenario.";
    summary.setAttribute("role","status");
    const heading=el("div",undefined,"quote-row quote-labels");
    heading.append(el("span","Supplier"),el("span","Landed cost"),el("span","ETA / margin"));
    container.replaceChildren(summary);
    $("detailBody").querySelector(".quote-table").replaceChildren(heading,...quotes.map(quote=>{
        const row=el("div",undefined,"quote-row"+(quote===feasible?" feasible":""));
        const vendor=el("span",vendors[quote.vendor]);
        if(quote.baseline)vendor.append(el("small","Current order"));
        else if(quote===feasible)vendor.append(el("small","Lowest-cost on-time quote"));
        const when=el("span",short(quote.arrival));
        when.append(el("small",slackLabel(quote.slack),quote.slack<0?"miss":"met"));
        row.append(vendor,el("strong",money(quote.total)),when);
        return row;
    }));
}

function drawSuppliers(){
    const groups=Object.entries(vendors).map(([id,name])=>({name,subset:rows.filter(order=>order.vendor===id)}))
        .filter(group=>group.subset.length);
    $("supplierCards").replaceChildren(...(groups.length?groups.map(({name,subset})=>{
        const stats=summarize(subset);
        const card=el("article");
        const meter=el("div",undefined,"supplier-meter");
        const fill=el("i");fill.style.width=((stats.otif??0)*100)+"%";meter.append(fill);
        meter.setAttribute("aria-hidden","true");
        card.append(el("h3",name),el("strong",fraction(stats.otif),"otif"),el("span",stats.received?`${stats.onTime} of ${stats.received} met OTIF`:"No received orders"),meter,
            el("p",money(stats.spend)+" order value · "+stats.open+" open"));
        return card;
    }):[noData("No supplier data for this selection.")]));
}

$("moreOrders").addEventListener("click",()=>{
    expanded=!expanded;
    if(!expanded&&!rows.slice(0,initialLimit).some(row=>row.id===selected)){
        selected=rows[0]?.id;
        delay=0;
        drawDetail();
    }
    drawRows();
});
for(const id of ["port","category","orderState"])$(id).addEventListener("change",draw);
$("export").addEventListener("click",()=>{
    const lines=[["po","port","vessel","part","category","supplier","quantity","unit_price_inr","freight_inr","landed_cost_inr","cutoff","eta_or_receipt","cutoff_margin_days","received_quantity","status"],
        ...rows.map(order=>[order.id,order.port,order.vessel,order.part,order.category,vendors[order.vendor],order.qty,order.unit,order.freight,cost(order,order.qty),order.due,order.arrival,margin(order),order.received,names[state(order)]])];
    const csv=lines.map(line=>line.map(value=>'"'+String(value??"").replaceAll('"','""')+'"').join(",")).join("\r\n")+"\r\n";
    const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));
    const link=el("a");link.href=url;link.download="sparewatch-orders.csv";link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
});
draw();
