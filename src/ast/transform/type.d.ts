/**
 * 4x4 matrix, column-major order
 */
export declare type Matrix = Float64Array;

/**
 * decomposition of a 3d matrix (see `decompose()`): translate → rotate → skew → scale
 */
export interface DecomposedMatrix3D {
    /**
     * translation on the x axis, in pixels
     */
    translateX: number;
    /**
     * translation on the y axis, in pixels
     */
    translateY: number;
    /**
     * translation on the z axis, in pixels
     */
    translateZ: number;
    /**
     * scale on the x axis
     */
    scaleX: number;
    /**
     * scale on the y axis
     */
    scaleY: number;
    /**
     * scale on the z axis
     */
    scaleZ: number;
    /**
     * skew of the x and y axes
     */
    skewXY: number;
    /**
     * skew of the x and z axes
     */
    skewXZ: number;
    /**
     * skew of the y and z axes
     */
    skewYZ: number;
    /**
     * rotation axis
     */
    rotateX: number;
    /**
     * rotation around the y axis
     */
    rotateY: number;
    /**
     * rotation around the z axis
     */
    rotateZ: number;
    /**
     * rotation angle in degrees
     */
    rotateAngle: number;
    /**
     * x component of the perspective
     */
    perspectiveX: number;
    /**
     * y component of the perspective
     */
    perspectiveY: number;
    /**
     * z component of the perspective
     */
    perspectiveZ: number;
    /**
     * w component of the perspective
     */
    perspectiveW: number;
}
