// Impact programs & projects. Each program is a document made of sections;
// add a new program by adding an entry to PROGRAMS.

export type Block =
  | { type: "p"; text: string; lead?: string }
  | { type: "list"; items: { lead?: string; text: string }[] }
  | { type: "table"; head: string[]; rows: string[][] }
  | { type: "h3"; text: string };

export type Section = { title: string; blocks: Block[] };

export type Program = {
  slug: string;
  title: string;
  subtitle: string;
  summary: string;
  status: string;
  preparedFor: string;
  version: string;
  sections: Section[];
  sources: string[];
};

const foodHub: Program = {
  slug: "food-hub",
  title: "Imbonggu Food Hub",
  subtitle:
    "Concept paper: a district food storage and market facility supplying school lunches, resource-sector caterers and town-centre retailers",
  summary:
    "One central Food Hub at Walume, fed by ward collection points, buying from registered gardens and selling to schools (DDA school lunches), mining and petroleum caterers, and town retailers.",
  status: "Concept paper",
  preparedFor: "John Kama Kongoi, candidate, Imbonggu Open",
  version: "Draft v1, 19 December 2026",
  sections: [
    {
      title: "1. The proposal in one page",
      blocks: [
        {
          type: "p",
          text: "Imbonggu families already grow more garden food than local roadside markets can absorb, and much of it is sold cheaply or spoils. At the same time, schools have no meal programme, and the mining and petroleum projects and the big town shops buy most of their fresh food from outside the district because local supply is not consistent, graded or reliable.",
        },
        {
          type: "p",
          lead: "The idea:",
          text: "one central Imbonggu Food Hub, fed by small ward collection points, that buys from registered household and group gardens, then cools, grades, packs and stores the food and sells it through three channels:",
        },
        {
          type: "list",
          items: [
            {
              lead: "Schools:",
              text: "the Imbonggu District Development Authority (DDA) buys from the Hub to provide school lunches. This is the guaranteed, steady base load that keeps the Hub running and farmers planting.",
            },
            {
              lead: "Resource sector:",
              text: "supply contracts with the landowner and contract caterers that feed mining and oil and gas camps, starting with the Southern Highlands and Hela operations.",
            },
            {
              lead: "Town retail:",
              text: "bulk sales of graded potato, kaukau, bulb onion and greens to supermarkets and wholesalers in Mendi, Mt Hagen, Lae and Port Moresby.",
            },
          ],
        },
        {
          type: "p",
          lead: "Why it can work:",
          text: "the school contract removes the biggest risk smallholders face (no buyer), and the cold room and grading line remove the biggest reason the big buyers say no (quality and consistency). Schools and the market channels share one building, one truck fleet and one farmer register.",
        },
        {
          type: "p",
          lead: "Recommended path:",
          text: "start with a 12-month pilot (one cool room, 10 to 15 collection points, 10 to 20 schools, one caterer contract), then scale to the full Hub once volumes and prices are proven.",
        },
      ],
    },
    {
      title: "2. What the research shows",
      blocks: [
        { type: "h3", text: "2.1 Imbonggu already has the land, the crops and the plans" },
        {
          type: "list",
          items: [
            {
              text: "Imbonggu District covers about 1,032 km² and had 80,994 people at the 2011 census; the current population will be noticeably higher (update from the 2024 census once district figures are released).",
            },
            {
              text: "FPDA potato officers rate Imbonggu and Ialibu-Pangia as well suited to potato, and FPDA and the Southern Highlands Provincial Government have run a K5 million Southern Highlands Potato Development Programme, partly because the province is still free of diseases found in other highlands provinces.",
            },
            {
              text: "The sitting MP proposed a vegetable depot with a cool room, storage and distribution at Walume station, chosen for its road, power and location at the junction of the Ialibu-Pangia and Mendi-Kagua-Tari roads. The provincial government also allocated K1 million (2021) for a roadside market at Kaupena near the Western Highlands border. The status of both needs to be checked on the ground (see Section 9).",
            },
            {
              text: "The Imbonggu DDA has also been promoting rice farming in Kiulnil and Wangeapul villages, which shows the DDA already funds agricultural extension.",
            },
          ],
        },
        { type: "h3", text: "2.2 Schools: a gap nobody is filling" },
        {
          type: "list",
          items: [
            {
              text: "FAO reports that, as of 2022, PNG has no national school meal programme. Primary-school children bring food from home or buy from vendors at the school; meals are provided mainly in secondary boarding schools.",
            },
            {
              text: "The 2026 Government Free Education Policy budget is K904.5 million, mostly as grants to schools, but it does not fund meals. A district-funded lunch programme would be new for Imbonggu and a clear point of difference.",
            },
            {
              text: "UNICEF and the PNG Government have been rolling out a School Nutrition Program in response to child malnutrition, which gives a national policy hook and a possible partner.",
            },
          ],
        },
        { type: "h3", text: "2.3 Resource sector: proven models, but quality is the gate" },
        {
          type: "list",
          items: [
            {
              text: "Hidden Valley mine buys from local smallholders through a local company (NKW Fresh) that supplies the mine caterer. Lihir buys from a women farmers' group in Namatanai that grew to more than 5,000 participants; surplus goes to the local hospital, high school and jail.",
            },
            {
              text: "ExxonMobil PNG's Hides Alliance Group buys fruit and vegetables direct from communities around the LNG project (since 2016). Santos, FPDA and the landowner caterer PNG Mining and Petroleum Hospitality Services are training farmers in Moran and Kutubu in quality control, harvesting and packaging, with model farms to follow.",
            },
            {
              text: "Research on the PNG LNG project estimated about 130 tonnes a week of fresh produce demand at construction peak, falling to about 2 tonnes a week in operations, and found most construction demand would be met by imports because buyers doubted local quality, variety and consistency. Lesson: camp demand is real but lumpy; plan for operations-phase volumes and treat new construction (for example Papua LNG, Porgera ramp-up) as upside.",
            },
            {
              text: "Formal buyers in PNG rank consistency, price and quality as their main tests, and PNG has no fresh-produce grading standard. The Hub should therefore adopt written grades and pack specs agreed with each buyer.",
            },
          ],
        },
        { type: "h3", text: "2.4 Storage is the missing link nationally" },
        {
          type: "list",
          items: [
            {
              text: "FPDA has described poor cold storage as a key constraint on PNG's roughly K2 billion fresh produce industry.",
            },
            {
              text: "The ADB-financed Fresh Food Marketing System Project (about US$53 million, with FPDA) is building seven District Aggregation Centres in Eastern Highlands feeding a Goroka distribution centre and Lae and Port Moresby distribution centres. Southern Highlands is not included. That is both a benchmark for design and costs (Package 1 for the seven centres is estimated at US$7.8 million, design-build-operate-maintain) and an argument for Imbonggu to be in the next phase.",
            },
            {
              text: "Solar cold rooms where farmers pay a small fee per crate are now common in East Africa and are promoted in PNG; they suit collection points away from reliable grid power.",
            },
          ],
        },
      ],
    },
    {
      title: "3. How the Hub would work",
      blocks: [
        {
          type: "p",
          lead: "Hub-and-spoke.",
          text: "Farmers deliver to a collection point in or near their ward on set days. Produce is weighed, graded and recorded against the farmer's ID, and paid by mobile money or bank transfer within an agreed number of days. A Hub truck collects from the points and brings produce to Walume for cooling, packing and dispatch.",
        },
        {
          type: "table",
          head: ["Stage", "What happens", "Who"],
          rows: [
            ["Plan", "Each term the Hub publishes what it will buy (crop, grade, kg, price band) based on school menus and buyer orders", "Hub manager with DAL/FPDA extension officers"],
            ["Grow", "Registered gardens plant to a staggered calendar so supply is steady, not all at once", "Farmer groups, women's and youth groups"],
            ["Collect", "Ward collection points with shade, scales and crates; optional small solar cool box", "Collection point clerk (local hire)"],
            ["Store", "Walume Hub: pre-cooling, cool rooms, ventilated dry store for kaukau, potato and onion", "Hub operations staff"],
            ["Sell", "School deliveries; caterer orders; town retail loads", "Hub logistics and sales"],
            ["Pay", "Farmers paid against weighed and graded intake; records published", "Hub finance, audited"],
          ],
        },
      ],
    },
    {
      title: "4. The facility",
      blocks: [
        {
          type: "p",
          text: "Indicative components for the central Hub at Walume. Sizes are starting assumptions for an engineer and quantity surveyor to confirm.",
        },
        {
          type: "table",
          head: ["Component", "Purpose"],
          rows: [
            ["Receiving and grading shed", "Covered unloading, washing, sorting tables, scales, crate wash"],
            ["Pre-cool and cool rooms (2 to 3 rooms)", "Greens, carrots, broccoli, cabbage at 2 to 8°C; separate room for fruit"],
            ["Ventilated dry store", "Kaukau, Irish potato, bulb onion and other long-keeping crops, kept dark and dry"],
            ["Packing area", "Pack to each buyer's spec; labels with farmer group and date"],
            ["School kitchen or meal-pack unit (phase 2)", "Option to prepare cooked or ready meals centrally if schools cannot cook"],
            ["Market hall", "Covered selling space for local vendors, replacing open-air selling; rented stalls fund cleaning and security"],
            ["Power and water", "Grid connection with solar plus battery and diesel backup for cool rooms; rainwater tanks and treated water for washing"],
            ["Fleet", "At least one refrigerated truck for long haul, one or two light trucks for collection points and schools"],
            ["Office, IT and security", "Farmer register, intake and payment system, fencing, lighting"],
          ],
        },
        {
          type: "p",
          lead: "Ward collection points:",
          text: "10 to 15 simple shelters on main roads, each with scales, crates, a lockable store and a clerk. Remote points can add a small solar cool box.",
        },
      ],
    },
    {
      title: "5. School lunch programme",
      blocks: [
        {
          type: "p",
          text: "The school channel is what makes the whole system bankable, so it needs to be designed carefully.",
        },
        {
          type: "list",
          items: [
            {
              lead: "Menu:",
              text: "built from what Imbonggu grows: kaukau, potato, greens, beans, corn, pumpkin, bananas, with eggs or tinned fish where budget allows. Rotate by season so the planting calendar follows the menu.",
            },
            {
              lead: "Delivery model options:",
              text: "(a) raw produce delivered weekly to schools that cook on site with paid parent cooks; or (b) prepared meals from the Hub kitchen for schools within a short drive. Most rural schools will need option (a).",
            },
            {
              lead: "Sizing formula:",
              text: "students × meals per week × school weeks × kg per meal = tonnes per year. As an illustration only, 10,000 students × 3 meals × 40 weeks × 0.3 kg is about 360 tonnes a year, roughly 9 tonnes a week. Real figures need the school enrolment list from the district education office.",
            },
            {
              lead: "Funding:",
              text: "DDA and Services Improvement Program allocations, with co-funding sought from the national School Nutrition Program, development partners (UNICEF, FAO, DFAT, MFAT) and resource-company community budgets.",
            },
            {
              lead: "Pilot:",
              text: "start with 10 to 20 schools near Walume, measure attendance and costs, then expand.",
            },
          ],
        },
      ],
    },
    {
      title: "6. Selling to the resource sector and town shops",
      blocks: [
        {
          type: "table",
          head: ["Buyer type", "What they will require", "How the Hub responds"],
          rows: [
            ["Camp caterers (mining, oil and gas)", "Food-safety compliance, consistent weekly volumes, written specs, invoices, often a registered company and insurance", "Register an operating company; agree specs and a weekly order; aim for basic food-safety certification; start with a small trial order"],
            ["Supermarkets and wholesalers (Mendi, Mt Hagen, Lae, POM)", "Graded, packed, cool-chain product; reliable delivery days; competitive price against Western Highlands supply", "Ship full truckloads on fixed days; focus on potato, onion, carrot and cabbage where Imbonggu is competitive"],
            ["Local institutions (hospitals, colleges, police, prisons)", "Steady supply at fair prices", "Use as overflow channel for surplus, following the Lihir example"],
          ],
        },
      ],
    },
    {
      title: "7. Ownership and governance",
      blocks: [
        { type: "p", text: "Suggested structure, to be tested with lawyers and the DDA:" },
        {
          type: "list",
          items: [
            { lead: "Asset owner:", text: "Imbonggu DDA owns the land and buildings." },
            {
              lead: "Operator:",
              text: "a district-owned company (for example \u201cImbonggu Fresh Ltd\u201d) runs the Hub on commercial terms under a management agreement, with a board that includes farmer-group and women's representatives and an independent finance member.",
            },
            {
              lead: "Farmers:",
              text: "registered groups can hold shares or receive an annual surplus payment, which builds loyalty and reduces side-selling.",
            },
            {
              lead: "Technical partners:",
              text: "FPDA (training, grading, potato seed), Southern Highlands DPI, NARI, and the caterers who will buy.",
            },
            {
              lead: "Transparency:",
              text: "publish prices paid, tonnes bought by ward, and audited accounts every year.",
            },
          ],
        },
      ],
    },
    {
      title: "8. Phasing",
      blocks: [
        {
          type: "table",
          head: ["Phase", "Timing", "Key steps"],
          rows: [
            ["0: Set-up", "First 100 days in office", "Confirm site and status of Walume depot and Kaupena market; register farmer groups; school enrolment list; FPDA and caterer MOUs; feasibility and costing"],
            ["1: Pilot", "Months 4 to 15", "One cool room and dry store at Walume; 10 to 15 collection points; 10 to 20 schools; one caterer contract; farmer payment system live"],
            ["2: Scale", "Years 2 to 3", "Full Hub build; refrigerated truck; town-retail contracts; all schools in district; market hall"],
            ["3: Extend", "Year 4 onward", "Seek inclusion in the next ADB/FPDA aggregation-centre phase; value-adding (chips, flour, packaged greens)"],
          ],
        },
      ],
    },
    {
      title: "9. Costs and what still needs to be found out",
      blocks: [
        {
          type: "p",
          text: "No reliable cost can be given until a site, design and quotes exist. Useful reference points:",
        },
        {
          type: "list",
          items: [
            {
              text: "The ADB/FPDA Eastern Highlands package is estimated at US$7.8 million for seven district aggregation centres including operation and maintenance, roughly US$1.1 million per centre at that standard.",
            },
            { text: "The Kaupena roadside market received a K1 million provincial allocation in 2021." },
          ],
        },
        {
          type: "p",
          lead: "Facts to confirm before costing:",
          text: "whether the Walume depot was built or funded and its condition; land title at Walume; grid power reliability; number of schools and enrolments; current volumes and prices for main crops; which caterers serve the Kutubu, Moran, Hides and Porgera sites and their buying terms.",
        },
      ],
    },
    {
      title: "10. Main risks",
      blocks: [
        {
          type: "table",
          head: ["Risk", "Mitigation"],
          rows: [
            ["School funding stops or arrives late, so farmers go unpaid", "Ring-fence a payment float; pay farmers from Hub cash, not from each school grant"],
            ["Supply glut at harvest, gaps between seasons", "Staggered planting calendar; dry storage; overflow to town markets and institutions"],
            ["Quality rejected by big buyers", "Written grades, training with FPDA, small trial orders first"],
            ["Power failure spoils cold stock", "Solar plus battery plus diesel backup; temperature monitoring with alarms"],
            ["Road and security problems on the Highlands Highway", "Fixed convoy days, local hire of drivers and guards, insurance"],
            ["Politicisation or misuse of funds", "Independent board member, published prices and accounts, audited annually; contracts awarded at arm's length"],
            ["Land disputes at the site", "Use state land at Walume station; confirm title before any build"],
          ],
        },
      ],
    },
    {
      title: "11. Decisions only you can make",
      blocks: [
        {
          type: "list",
          items: [
            { text: "Is this a new plank (number 6) of the Imbonggu Open platform, or part of an existing one?" },
            {
              text: "Do you build on the sitting MP's Walume depot proposal, or position the Hub as a different, larger model? This is both a practical and a campaign-messaging choice.",
            },
            {
              text: "How big a school promise to make: a pilot of 10 to 20 schools, or all schools in the district within the term?",
            },
            {
              text: "Ownership: district-owned company, cooperative, or a joint venture with a private operator or a landowner caterer?",
            },
            {
              text: "Whether any of your own companies should have a role (for example fleet tracking or cold-room temperature monitoring). If so, it should be declared and procured at arm's length to protect the project and your candidacy.",
            },
          ],
        },
      ],
    },
  ],
  sources: [
    "Wikipedia, Imbonggu District (2011 census figures)",
    "Loop PNG, Vegetable market depot for Imbonggu (Walume proposal)",
    "The National, Proper market (Kaupena, 14 July 2021); A new frontier of agriculture in PNG (SHP potato programme); Poor storage facilities affect fresh produce; Mining industry providing sustainable food solutions",
    "FreshPlaza, Southern Highlands districts should free up land for potato production",
    "FM100, Imbonggu DDA boost rice farming in rural villages",
    "FAO School Food Global Hub, Papua New Guinea",
    "PNG Department of Education, Ministerial Policy Statement 01/2026 (GFEP 2026)",
    "UNICEF PNG, School Nutrition Program press release (Oct 2024)",
    "Chang et al., Meeting the demand for fresh produce from the PNG LNG market; Chang and Griffith, Assessing buyers' requirements for fresh produce in PNG",
    "ExxonMobil PNG, Hides Alliance Group; Newcrest, Meri farmers program; Santos, Partnership with FPDA",
    "ADB, Fresh Food Marketing System Project (59206-001) market sounding notice",
  ],
};

export const PROGRAMS: Program[] = [foodHub];

export function getProgram(slug: string): Program | undefined {
  return PROGRAMS.find((p) => p.slug === slug);
}
