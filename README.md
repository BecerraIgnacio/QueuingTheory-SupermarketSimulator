# SuperMart Tycoon: Simulador de Fenómenos de Espera

## Descripcin del Proyecto
Este proyecto es una simulación interactiva diseñada para visualizar y experimentar con los conceptos fundamentales de la **Teoría de Colas** (Fenómenos de Espera). A través de una interfaz gamificada, el usuario asume el rol de gerente de un supermercado, enfrentándose al problema clásico de optimización: **minimizar el costo total del sistema equilibrando el costo del servicio y el costo de la espera.**

El simulador permite observar en tiempo real cómo la aleatoriedad y la capacidad del servicio impactan en la estabilidad y rentabilidad del sistema.

## Fundamentos Teóricos (Modelo M/M/s)
El simulador se basa en un sistema de colas con múltiples servidores, aproximándose al modelo **M/M/s**:

*   **Llegadas (M):** Los clientes llegan siguiendo un **Proceso de Poisson**. Los tiempos entre llegadas se distribuyen exponencialmente ($P(t) = \lambda e^{-\lambda t}$), lo que garantiza una aleatoriedad realista.
*   **Servicio (M/G/s):** Si bien teóricamente es Markoviano, en la simulación el tiempo de servicio depende de la cantidad de productos (variable aleatoria) y la eficiencia del cajero.
*   **Servidores (s):** El número de cajas ($s$) es variable y controlado por el usuario.

### Parámetros Clave
El dashboard muestra en tiempo real las métricas críticas para la evaluación de fenómenos de espera:

1.  **Lambda ($\lambda$):** Tasa media de llegadas (clientes/minuto).
2.  **Mu ($\mu$):** Tasa media de servicio por servidor (clientes/minuto).
3.  **Rho ($\rho$) - Factor de Utilización:**
    $$ \rho = \frac{\lambda}{s \cdot \mu} $$
    *   Define la estabilidad del sistema. Si $\rho > 1$, la cola crece infinitamente (inestabilidad).
4.  **L (Longitud):** Número promedio de clientes en el sistema (cola + servicio).
5.  **W (Tiempo de Espera):** Tiempo promedio que un cliente pasa en el sistema (Verificación de la **Ley de Little**: $L = \lambda W$).

## Dinámica de la Simulación y Variables Reales

A diferencia de los modelos estáticos de libro de texto, este simulador introduce variables del mundo real que afectan la toma de decisiones:

### 1. Costos Operativos vs. Costos de Oportunidad
El objetivo no es solo limpiar la cola, sino maximizar el beneficio bajo la función de costo total:
$$ CT = C_{servicio} \cdot s + C_{espera} \cdot L $$

*   **Costo de Servicio:** Salarios de los cajeros ($4/seg). Abrir muchas cajas reduce la cola pero dispara los costos fijos.
*   **Costo de Espera (Implícito):** Se modela a través de la **Paciencia y Reputación**. Colas largas agotan la paciencia (barra de progreso).

### 2. Abandono (Reneging) y Rechazo (Balking)
*   **Reneging:** Si un cliente espera demasiado, abandona la cola ("cliente enojado"). Esto representa una venta perdida y un daño a la reputación.
*   **Consecuencia Económica:** La "Popularidad" disminuye con cada cliente enojado, reduciendo la tasa de llegada futura ($\lambda_{eff} < \lambda$), simulando la pérdida de cuota de mercado.

### 3. Rendimiento Decreciente
Se implementa un factor de **"Gestión Operativa"**:
$$ \mu_{eff} = \mu_{base} \cdot (1 - overhead) $$
A medida que se agregan más cajas ($s$), la eficiencia individual disminuye ligeramente (8% de penalización por caja extra), simulando la complejidad logística y administrativa de gestionar grandes equipos. Esto evita la solución trivial de "abrir infinitas cajas".

## Instrucciones de Uso

1.  **Inicio:** Seleccione la ubicación (Rural, Suburbios, Centro) para definir la demanda base ($\lambda$).
2.  **Control:** Utilice los botones para **Abrir Caja** o **Cerrar Caja**.
3.  **Observación:** Monitoree los gráficos de *Tendencia de Capital* y *Flujo de Caja*.
    *   **Verde:** Ingresos > Gastos.
    *   **Rojo:** Gastos > Ingresos (Zona de peligro).
4.  **Bancarrota:** El juego termina si el dinero llega a 0 o si la reputación cae a 0% (Expulsión del mercado).

## Experimentación Sugerida

Para comprender los fenómenos de espera, se sugiere probar los siguientes escenarios:

1.  **El límite de estabilidad:** Ajuste el número de cajas para que $\rho \approx 95\%$. Observe cómo la cola fluctúa violentamente debido a la varianza estocástica.
2.  **Sobrecarga:** Reduzca las cajas hasta que $\rho > 100\%$. Observe el crecimiento lineal de la cola y el eventual colapso por abandono de clientes.
3.  **Sobrecapacidad:** Abra todas las cajas. Observe cómo $W$ tiende a 0, pero el sistema entra en bancarrota por costos salariales excesivos.

---
*Desarrollado como herramienta didáctica para la materia de Métodos y Modelos.*
