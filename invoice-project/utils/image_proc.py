import cv2
import numpy as np

# PARAMETERS FOR IMAGE PROCESSING
sharpen_kernel = np.array([[0, -1, 0], [-1, 5, -1], [0, -1, 0]])


def sharpen_image(image):
    """
    Assumes image is a BGR image.
    """

    image = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)

    # apply black-white threshold
    # _, thresh = cv2.threshold(image, 150, 255, cv2.THRESH_BINARY)

    sharpened = cv2.filter2D(image, ddepth=-1, kernel=sharpen_kernel)

    # Debug
    cv2.imshow("original image", image)
    cv2.imshow("thresh", image)
    cv2.imshow("sharpened image", sharpened)
    cv2.waitKey(0)


def main():
    PATH = "/home/kenrickmh/AI-DECE/invoice-project/test_images/mandiri_statement.png"
    image = cv2.imread(PATH)
    sharpen_image(image)


# FOR testing
if __name__ == "__main__":
    main()
