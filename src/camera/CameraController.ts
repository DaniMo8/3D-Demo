import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Ray } from "@babylonjs/core/Culling/ray";
import type { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
import { InputManager } from "../input/InputManager";

/** Simple free-fly camera controller for development and validation scenes. */
export class CameraController {
  private camera: FreeCamera | null = null;
  private readonly lookSensitivity = 0.0019;
  private readonly moveSpeed = 8.5;
  private readonly fastMultiplier = 1.75;
  private readonly gravity = -22;
  private readonly jumpVelocity = 8.2;
  private readonly eyeHeight = 1.7;
  private readonly groundLevel = -1.25;
  private readonly groundAcceleration = 60;
  private readonly airAcceleration = 18;
  private readonly groundFriction = 10;
  private readonly stopSpeed = 3.2;
  private verticalVelocity = 0;
  private grounded = false;
  private planarVelocity = Vector3.Zero();

  constructor(private readonly input: InputManager) {}

  /** Attaches the controller to the active scene camera. */
  attach(camera: FreeCamera): void {
    this.camera = camera;
    camera.checkCollisions = true;
    camera.ellipsoid.set(0.45, 0.9, 0.45);
    camera.ellipsoidOffset.set(0, 0.9, 0);
    this.verticalVelocity = 0;
    this.planarVelocity.setAll(0);
    this.grounded = camera.position.y <= this.groundLevel + this.eyeHeight + 0.001;
  }

  /** Detaches the controller from the current camera. */
  detach(): void {
    this.camera = null;
    this.verticalVelocity = 0;
    this.grounded = false;
    this.planarVelocity.setAll(0);
  }

  /** Applies one frame of look and movement input to the attached camera. */
  update(deltaSeconds: number): void {
    if (!this.camera) {
      return;
    }

    const camera = this.camera;
    const look = this.input.consumeLookDelta();
    camera.rotation.y += look.x * this.lookSensitivity;
    camera.rotation.x += look.y * this.lookSensitivity;
    camera.rotation.x = Math.max(-1.45, Math.min(1.45, camera.rotation.x));

    const maxSpeed = this.input.isKeyDown("ShiftLeft") || this.input.isKeyDown("ShiftRight")
      ? this.moveSpeed * this.fastMultiplier
      : this.moveSpeed;

    const forward = camera.getDirection(Vector3.Forward()).normalize();
    const right = camera.getDirection(Vector3.Right()).normalize();
    forward.y = 0;
    right.y = 0;
    forward.normalize();
    right.normalize();

    let wishDirection = Vector3.Zero();

    if (this.input.isKeyDown("KeyW")) {
      wishDirection = wishDirection.add(forward);
    }
    if (this.input.isKeyDown("KeyS")) {
      wishDirection = wishDirection.subtract(forward);
    }
    if (this.input.isKeyDown("KeyD")) {
      wishDirection = wishDirection.add(right);
    }
    if (this.input.isKeyDown("KeyA")) {
      wishDirection = wishDirection.subtract(right);
    }

    if (this.grounded) {
      this.applyGroundFriction(deltaSeconds);
    }

    if (wishDirection.lengthSquared() > 0) {
      wishDirection = wishDirection.normalize();
      this.accelerateTowards(
        wishDirection,
        maxSpeed,
        this.grounded ? this.groundAcceleration : this.airAcceleration,
        deltaSeconds
      );
    }

    camera.position.addInPlace(this.planarVelocity.scale(deltaSeconds));

    if (this.grounded && this.input.consumeKeyPress("Space")) {
      this.verticalVelocity = this.jumpVelocity;
      this.grounded = false;
    }

    this.verticalVelocity += this.gravity * deltaSeconds;
    camera.position.y += this.verticalVelocity * deltaSeconds;

    const standingY = this.resolveStandingY(camera);
    if (camera.position.y <= standingY) {
      camera.position.y = standingY;
      this.verticalVelocity = 0;
      this.grounded = true;
      return;
    }

    this.grounded = false;
  }

  private resolveStandingY(camera: FreeCamera): number {
    const minimumStandingY = this.groundLevel + this.eyeHeight;
    const origin = camera.position.add(new Vector3(0, 0.6, 0));
    const ray = new Ray(origin, Vector3.Down(), this.eyeHeight + 3);
    const hit = camera.getScene().pickWithRay(ray, (mesh) => Boolean(mesh.metadata?.walkable));

    if (!hit?.hit || !hit.pickedPoint) {
      return minimumStandingY;
    }

    return Math.max(minimumStandingY, hit.pickedPoint.y + this.eyeHeight);
  }

  private applyGroundFriction(deltaSeconds: number): void {
    const speed = Math.hypot(this.planarVelocity.x, this.planarVelocity.z);

    if (speed <= 0.0001) {
      this.planarVelocity.x = 0;
      this.planarVelocity.z = 0;
      return;
    }

    const control = Math.max(speed, this.stopSpeed);
    const drop = control * this.groundFriction * deltaSeconds;
    const nextSpeed = Math.max(0, speed - drop);
    const scale = nextSpeed / speed;
    this.planarVelocity.x *= scale;
    this.planarVelocity.z *= scale;
  }

  private accelerateTowards(direction: Vector3, wishSpeed: number, acceleration: number, deltaSeconds: number): void {
    const currentSpeed = this.planarVelocity.x * direction.x + this.planarVelocity.z * direction.z;
    const additionalSpeed = wishSpeed - currentSpeed;

    if (additionalSpeed <= 0) {
      return;
    }

    const accelSpeed = Math.min(additionalSpeed, acceleration * deltaSeconds * wishSpeed);
    this.planarVelocity.x += direction.x * accelSpeed;
    this.planarVelocity.z += direction.z * accelSpeed;
  }
}
