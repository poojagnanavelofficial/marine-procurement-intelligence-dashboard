# Sparewatch

A marine spare-parts procurement dashboard built on 18 fictional orders across Chennai, Thoothukudi, Kochi and Visakhapatnam. The snapshot, vessels, suppliers, quotes, and outcomes are simulated.

Serve locally with `python -m http.server 8000 --directory public`. Select an open order to compare supplier quotes and move the delivery-delay slider. Each scenario shifts all listed dates by the same number of calendar days. The tool reports which quote has the lowest modeled cost among those meeting the cutoff. Modeled landed cost includes unit price times quantity plus freight. Taxes, duties, and other charges are outside the sample. Supplier OTIF includes received orders only and treats an order as successful when both date and full quantity requirements were met.

Port, category and order status filters affect the metrics, order list, supplier cards, and CSV export. Scenarios are local comparisons and do not amend purchase orders.
