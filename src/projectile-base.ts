import { RunService, Workspace } from "@rbxts/services";

export interface ProjectileConfig {
	/** Starting position of the projectile */
	origin: Vector3;
	/** Initial velocity vector */
	velocity: Vector3;
	/** Acceleration due to gravity (default: -50 studs/s²) */
	gravity?: number;
	/** Maximum lifetime in seconds before auto-destruction */
	lifetime?: number;
	/** Function called when projectile hits something */
	onHit?: (hit: BasePart, position: Vector3) => void;
	/** Function called when projectile is destroyed */
	onDestroy?: () => void;
}

export class ProjectileBase {
	public readonly config: Required<ProjectileConfig>;
	public readonly startTime: number;
	
	private currentPosition: Vector3;
	private currentVelocity: Vector3;
	private connection?: RBXScriptConnection;
	private destroyed = false;

	constructor(config: ProjectileConfig) {
		this.config = {
			gravity: -50,
			lifetime: 10,
			onHit: () => {},
			onDestroy: () => {},
			...config,
		};
		
		this.startTime = tick();
		this.currentPosition = config.origin;
		this.currentVelocity = config.velocity;
		
		this.start();
	}

	/** Get the current position of the projectile */
	public getPosition(): Vector3 {
		return this.currentPosition;
	}

	/** Get the current velocity of the projectile */
	public getVelocity(): Vector3 {
		return this.currentVelocity;
	}

	/** Get the age of the projectile in seconds */
	public getAge(): number {
		return tick() - this.startTime;
	}

	/** Check if the projectile has been destroyed */
	public isDestroyed(): boolean {
		return this.destroyed;
	}

	/** Manually destroy the projectile */
	public destroy(): void {
		if (this.destroyed) return;
		
		this.destroyed = true;
		this.connection?.Disconnect();
		this.config.onDestroy();
	}

	/** Start the projectile simulation */
	private start(): void {
		this.connection = RunService.Heartbeat.Connect((deltaTime: number) => {
			this.update(deltaTime);
		});
	}

	/** Update projectile physics each frame */
	private update(deltaTime: number): void {
		if (this.destroyed) return;

		// Check lifetime
		if (this.getAge() >= this.config.lifetime) {
			this.destroy();
			return;
		}

		// Apply gravity to velocity
		const gravityVector = new Vector3(0, this.config.gravity * deltaTime, 0);
		this.currentVelocity = this.currentVelocity.add(gravityVector);

		// Calculate new position
		const displacement = this.currentVelocity.mul(deltaTime);
		const newPosition = this.currentPosition.add(displacement);

		// Perform raycast for collision detection
		const raycastParams = new RaycastParams();
		raycastParams.FilterType = Enum.RaycastFilterType.Blacklist;
		raycastParams.FilterDescendantsInstances = [];

		const raycastResult = Workspace.Raycast(
			this.currentPosition,
			displacement,
			raycastParams
		);

		if (raycastResult) {
			// Hit something
			this.currentPosition = raycastResult.Position;
			this.config.onHit(raycastResult.Instance, raycastResult.Position);
			this.destroy();
		} else {
			// No collision, update position
			this.currentPosition = newPosition;
		}
	}
}
