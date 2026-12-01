export const snapshot="2026-11-29";
export const vendors={
    atlas:"Atlas Marine Supply",reef:"Reefline Spares",keel:"Keelworks Industrial",harbor:"Harborline Trading"
};
export const ports=["Chennai","Thoothukudi","Kochi","Visakhapatnam"];
const date=day=>day<0?`2026-11-${String(29+day).padStart(2,"0")}`:day<2?`2026-11-${29+day}`:`2026-12-${String(day-1).padStart(2,"0")}`;
const active=(id,port,vessel,part,category,qty,vendor,unit,freight,due,arrival,quotes)=>({
    id,port,vessel,part,category,qty,vendor,unit,freight,due:date(due),arrival:date(arrival),received:null,
    quotes:quotes.map(([vendor,unit,freight,eta])=>({vendor,unit,freight,arrival:date(eta)}))
});
const closed=(id,port,vessel,part,category,qty,vendor,unit,freight,due,arrival,received)=>({
    id,port,vessel,part,category,qty,vendor,unit,freight,due:date(due),arrival:date(arrival),received,quotes:[]
});
export const orders=[
    active("PO-1048","Chennai","MV Kaveri Dawn","Auxiliary pump seal kit","Mechanical",4,"atlas",14600,6600,4,7,
        [["reef",16100,8400,2],["keel",14900,7200,5],["harbor",16900,9900,3]]),
    active("PO-1049","Thoothukudi","MV Coral Current","Generator voltage regulator","Electrical",2,"reef",32800,8200,3,4,
        [["atlas",36500,6900,2],["harbor",34750,11000,3],["keel",31000,7600,6]]),
    active("PO-1050","Kochi","MV Malabar Tide","Mooring line assembly","Deck",6,"keel",12300,13800,6,5,
        [["atlas",13700,12200,4],["reef",11900,14400,7],["harbor",12800,14800,5]]),
    active("PO-1051","Chennai","MV Kaveri Dawn","Fuel separator filter","Mechanical",15,"harbor",2200,4300,5,2,
        [["reef",2050,6200,3],["atlas",2400,3900,3],["keel",1990,4300,6]]),
    active("PO-1052","Visakhapatnam","MV Eastern Reach","Bilge level switch","Electrical",5,"atlas",8700,5500,7,6,
        [["reef",9200,5800,4],["keel",8200,7200,6],["harbor",9950,7900,5]]),
    active("PO-1053","Thoothukudi","MV Coral Current","Pilot ladder spreader","Deck",8,"harbor",4600,8200,7,3,
        [["keel",4150,7700,5],["reef",3980,8100,6],["atlas",4400,7200,5]]),
    active("PO-1054","Chennai","MV Bay Lantern","Compressor pressure gauge","Mechanical",3,"keel",7100,4700,3,3,
        [["atlas",7350,4900,2],["reef",6900,5700,4],["harbor",8000,6400,1]]),
    active("PO-1055","Kochi","MV Malabar Tide","Cable gland kit","Electrical",10,"reef",1980,3900,8,4,
        [["atlas",2100,4100,3],["keel",1980,4250,6],["harbor",1940,4900,7]]),
    closed("PO-1036","Chennai","MV Bay Lantern","Injector nozzle set","Mechanical",6,"atlas",7400,4600,-13,-14,6),
    closed("PO-1037","Thoothukudi","MV Coral Current","Shackle set","Deck",12,"keel",3050,5400,-12,-12,12),
    closed("PO-1038","Kochi","MV Malabar Tide","Breaker assembly","Electrical",3,"reef",17800,3800,-10,-9,3),
    closed("PO-1039","Visakhapatnam","MV Eastern Reach","Strainer basket","Mechanical",4,"harbor",5100,5100,-9,-11,4),
    closed("PO-1040","Chennai","MV Kaveri Dawn","Engine hose kit","Mechanical",7,"reef",7900,6400,-8,-8,6),
    closed("PO-1041","Thoothukudi","MV Coral Current","Deck light fitting","Electrical",5,"atlas",6800,4400,-7,-6,5),
    closed("PO-1042","Kochi","MV Malabar Tide","Mooring chain stopper","Deck",2,"keel",12800,6900,-6,-7,2),
    closed("PO-1043","Visakhapatnam","MV Eastern Reach","Temperature probe","Electrical",8,"harbor",4600,5600,-4,-4,8),
    closed("PO-1044","Chennai","MV Bay Lantern","Pump bearing set","Mechanical",5,"reef",9400,4500,-3,-4,5),
    closed("PO-1045","Chennai","MV Kaveri Dawn","Deck cleat assembly","Deck",6,"keel",3600,3800,-2,-2,6)
];
const ms=86400000;
export const daysBetween=(a,b)=>(Date.parse(b)-Date.parse(a))/ms;
export function addDays(date,days){
    return new Date(Date.parse(date)+days*ms).toISOString().slice(0,10);
}
export const cost=(quote,quantity)=>quote.unit*quantity+quote.freight;
export const margin=(order,arrival=order.arrival)=>daysBetween(arrival,order.due);
export const state=order=>order.received!==null?"received":margin(order)<0?"late":margin(order)<=2?"tight":"clear";
export function summarize(rows){
    const received=rows.filter(o=>o.received!==null);
    const onTime=received.filter(o=>margin(o)>=0&&o.received>=o.qty);
    return {spend:rows.reduce((sum,o)=>sum+cost(o,o.qty),0),open:rows.length-received.length,
        late:rows.filter(o=>state(o)==="late").length,tight:rows.filter(o=>state(o)==="tight").length,
        otif:received.length?onTime.length/received.length:null,received:received.length,onTime:onTime.length};
}
export function quotesFor(order,delay){
    const baseline={vendor:order.vendor,unit:order.unit,freight:order.freight,arrival:order.arrival,baseline:true};
    return [baseline,...order.quotes].map(quote=>{
        const arrival=addDays(quote.arrival,delay);
        return {...quote,arrival,slack:margin(order,arrival),total:cost(quote,order.qty)};
    }).sort((a,b)=>a.total-b.total||a.arrival.localeCompare(b.arrival));
}
